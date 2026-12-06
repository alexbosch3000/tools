// Public API of the AI area: runs an analysis for a note, automatically or on request, with audit and quota.
package io.github.alexbosch3000.voicenotes.assistant;

import io.github.alexbosch3000.voicenotes.assistant.AiCallRepository.AiCall;
import io.github.alexbosch3000.voicenotes.assistant.AiCallRepository.Trigger;
import io.github.alexbosch3000.voicenotes.notes.Note;
import io.github.alexbosch3000.voicenotes.notes.NoteService;
import io.github.alexbosch3000.voicenotes.shared.ConflictException;
import io.github.alexbosch3000.voicenotes.shared.UnavailableException;
import io.github.alexbosch3000.voicenotes.themes.Theme;
import io.github.alexbosch3000.voicenotes.themes.ThemeService;
import io.opentelemetry.instrumentation.annotations.SpanAttribute;
import io.opentelemetry.instrumentation.annotations.WithSpan;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;

/**
 * The note's kept text is redacted, sent with the active themes, and the answer validated before it is
 * stored as a suggestion: the note itself never changes until the owner accepts. Every call is
 * recorded in the audit log, whatever its outcome, and counts against the daily quota. No transaction
 * is held while the AI answers.
 */
@Service
public class AssistantService {

    private static final Logger LOG = LoggerFactory.getLogger(AssistantService.class);
    /** Longest clarified text accepted, as for a note edited by the owner. */
    static final int MAX_TEXT = 20_000;

    private final AiProperties properties;
    private final ObjectProvider<NoteAssistant> assistant;
    private final NoteService notes;
    private final ThemeService themes;
    private final AiCallRepository calls;
    private final DailyQuota quota;
    private final AiMetrics metrics;
    private final Clock clock;

    AssistantService(AiProperties properties, ObjectProvider<NoteAssistant> assistant, NoteService notes,
            ThemeService themes, AiCallRepository calls, DailyQuota quota, AiMetrics metrics, Clock clock) {
        this.properties = properties;
        this.assistant = assistant;
        this.notes = notes;
        this.themes = themes;
        this.calls = calls;
        this.quota = quota;
        this.metrics = metrics;
        this.clock = clock;
    }

    public AiProperties settings() {
        return properties;
    }

    /** Whether the AI may be called at all: enabled, with a client. */
    public boolean enabled() {
        return properties.enabled() && assistant.getIfAvailable() != null;
    }

    public int callsToday() {
        return quota.usedToday();
    }

    /** Records that a note was not sent automatically, and why: what the local steps and settings save. */
    public void skipped(String reason) {
        metrics.skipped(reason);
    }

    /** Runs the automatic analysis the processing plan decided; a failure is recorded, never retried. */
    public Outcome analyseAutomatically(String noteId, Set<AiFeature> features) {
        try {
            return analyse(noteId, features, Trigger.AUTO);
        } catch (AssistantException e) {
            return e.outcome();
        }
    }

    /**
     * Analyses a note at the owner's request: the features not switched off, the theme only when the note
     * has none and none was found locally.
     */
    public Note analyseOnRequest(String noteId) {
        Note note = notes.get(noteId);
        if (!enabled()) {
            throw new ConflictException("L'IA n'est pas activée.");
        }
        if (note.noAi()) {
            throw new ConflictException("Cette note ne doit pas être envoyée à l'IA.");
        }
        if (note.text() == null || note.text().isBlank()) {
            throw new ConflictException("Cette note n'a pas encore de texte.");
        }
        Set<AiFeature> features = EnumSet.noneOf(AiFeature.class);
        if (properties.clarify() != AiMode.OFF) {
            features.add(AiFeature.CLARIFY);
        }
        if (properties.classify() != AiMode.OFF && note.themeId() == null
                && (note.suggestion() == null || note.suggestion().themeId() == null)) {
            features.add(AiFeature.CLASSIFY);
        }
        if (features.isEmpty()) {
            throw new ConflictException("Rien à demander à l'IA pour cette note.");
        }
        if (callsToday() >= properties.maxCallsPerDay()) {
            throw new ConflictException("Le nombre d'appels à l'IA autorisés aujourd'hui est atteint.");
        }
        try {
            analyse(noteId, features, Trigger.MANUAL);
        } catch (AssistantException e) {
            throw new UnavailableException("L'IA n'a pas pu traiter la note. Réessayez plus tard.");
        }
        return notes.get(noteId);
    }

    @WithSpan
    Outcome analyse(@SpanAttribute("voicenotes.note.id") String noteId, Set<AiFeature> features, Trigger trigger) {
        NoteAssistant client = assistant.getObject();
        Note note = notes.get(noteId);
        String text = note.text() == null ? "" : note.text();
        Redactor.Redacted redacted = properties.redact() ? Redactor.redact(text) : Redactor.none(text);
        List<Theme> active = themes.active();
        Instant start = clock.instant();
        try {
            NoteAssistant.Answer answer = client.analyse(PromptBuilder.build(redacted.text(), active, features));
            AnalysisValidator.Result result = AnalysisValidator.validate(answer.analysis(), features,
                    active.stream().map(Theme::id).collect(Collectors.toSet()), redacted, MAX_TEXT);
            store(noteId, result);
            record(noteId, start, trigger, features, result.outcome(), answer.inputTokens(), answer.outputTokens(),
                    answer.requestId());
            return result.outcome();
        } catch (AssistantException e) {
            record(noteId, start, trigger, features, e.outcome(), e.inputTokens(), e.outputTokens(), e.requestId());
            throw e;
        }
    }

    private void store(String noteId, AnalysisValidator.Result result) {
        AnalysisValidator.Clarification clarification = result.clarification();
        if (clarification != null) {
            notes.suggestClarification(noteId, clarification.title(), clarification.text(), clarification.intent());
        }
        AnalysisValidator.Classification classification = result.classification();
        if (classification != null && (classification.themeId() != null || classification.newTheme() != null)) {
            notes.suggestThemeByAi(noteId, classification.themeId(), classification.newTheme());
        }
    }

    private void record(String noteId, Instant start, Trigger trigger, Set<AiFeature> features, Outcome outcome,
            long inputTokens, long outputTokens, @Nullable String requestId) {
        Instant end = clock.instant();
        calls.insert(new AiCall(noteId, end, trigger, features, properties.model(), inputTokens, outputTokens,
                Duration.between(start, end).toMillis(), outcome, requestId));
        metrics.called(features, outcome, inputTokens, outputTokens);
        LOG.atInfo().addKeyValue("voicenotes.note.id", noteId).addKeyValue("voicenotes.ai.trigger", trigger)
                .addKeyValue("voicenotes.ai.features", features).addKeyValue("voicenotes.ai.outcome", outcome)
                .addKeyValue("gen_ai.usage.input_tokens", inputTokens)
                .addKeyValue("gen_ai.usage.output_tokens", outputTokens)
                .addKeyValue("voicenotes.ai.request_id", requestId).log("AI call");
    }
}
