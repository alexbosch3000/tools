// Background processing of captured notes, one at a time: transcription with retries, theme suggestion, AI.
package io.github.alexbosch3000.voicenotes.processing;

import io.github.alexbosch3000.voicenotes.assistant.AssistantService;
import io.github.alexbosch3000.voicenotes.notes.Note;
import io.github.alexbosch3000.voicenotes.notes.NoteCaptured;
import io.github.alexbosch3000.voicenotes.notes.NoteService;
import io.github.alexbosch3000.voicenotes.notes.SuggestionSource;
import io.github.alexbosch3000.voicenotes.shared.UnavailableException;
import io.github.alexbosch3000.voicenotes.themes.Theme;
import io.github.alexbosch3000.voicenotes.themes.ThemeClassifier;
import io.github.alexbosch3000.voicenotes.themes.ThemeService;
import io.github.alexbosch3000.voicenotes.transcription.SpeechToText;
import io.opentelemetry.instrumentation.annotations.SpanAttribute;
import io.opentelemetry.instrumentation.annotations.WithSpan;
import jakarta.annotation.PreDestroy;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * A single thread processes the queue, so that the NAS never runs two transcriptions side by side.
 * Notes are queued when captured, when handed back by the owner, at startup (to resume what a restart
 * interrupted) and every half minute for the retries that became due. A note already queued is not
 * queued twice. {@link ProcessingPlan} decides which steps a note needs.
 */
@Component
class ProcessingWorker {

    private static final Logger LOG = LoggerFactory.getLogger(ProcessingWorker.class);
    /** Filed notes the theme suggestions learn from, most recent first. */
    static final int HISTORY_SIZE = 1000;

    private final NoteService notes;
    private final ThemeService themes;
    private final SpeechToText stt;
    private final AssistantService assistant;
    private final ProcessingMetrics metrics;
    private final Clock clock;
    private final ExecutorService executor =
            Executors.newSingleThreadExecutor(Thread.ofVirtual().name("note-processing").factory());
    private final Set<String> queued = ConcurrentHashMap.newKeySet();

    ProcessingWorker(NoteService notes, ThemeService themes, SpeechToText stt, AssistantService assistant,
            ProcessingMetrics metrics, Clock clock) {
        this.notes = notes;
        this.themes = themes;
        this.stt = stt;
        this.assistant = assistant;
        this.metrics = metrics;
        this.clock = clock;
    }

    @EventListener(ApplicationReadyEvent.class)
    void resume() {
        notes.dueForProcessing().forEach(this::enqueue);
    }

    @Scheduled(initialDelay = 30, fixedDelay = 30, timeUnit = TimeUnit.SECONDS)
    void pollDue() {
        notes.dueForProcessing().forEach(this::enqueue);
    }

    @TransactionalEventListener
    void captured(NoteCaptured event) {
        enqueue(event.noteId());
    }

    private void enqueue(String noteId) {
        if (queued.add(noteId)) {
            executor.execute(() -> {
                try {
                    process(noteId);
                } catch (RuntimeException e) {
                    LOG.atError().addKeyValue("voicenotes.note.id", noteId).setCause(e).log("Note processing failed");
                } finally {
                    queued.remove(noteId);
                }
            });
        }
    }

    @WithSpan
    void process(@SpanAttribute("voicenotes.note.id") String noteId) {
        Optional<Note> note = notes.find(noteId);
        if (note.isPresent() && ProcessingPlan.transcribe(note.get())) {
            if (!transcribe(note.get())) {
                return;
            }
            note = notes.find(noteId);
        }
        if (note.isPresent() && ProcessingPlan.classify(note.get())) {
            classify(note.get());
            notes.find(noteId).ifPresent(this::askAi);
        }
    }

    /** Right after the local suggestion, once: the AI is never called again automatically for a note. */
    private void askAi(Note note) {
        ProcessingPlan.AiPlan plan = ProcessingPlan.ai(note, assistant.settings(), assistant.enabled(),
                assistant.enabled() ? assistant.callsToday() : 0);
        if (plan.skipped() != null) {
            assistant.skipped(plan.skipped());
        }
        if (!plan.features().isEmpty()) {
            assistant.analyseAutomatically(note.id(), plan.features());
        }
    }

    /** @return whether the note was transcribed; otherwise it waits for a retry or was given up */
    private boolean transcribe(Note note) {
        String noteId = note.id();
        NoteService.PendingAudio audio = notes.pendingAudio(noteId).orElse(null);
        if (audio == null) {
            return false;
        }
        Instant start = clock.instant();
        try {
            String transcript = stt.transcribe(audio.bytes(), audio.contentType(), vocabulary());
            notes.transcribed(noteId, transcript);
            metrics.transcribed(Duration.between(start, clock.instant()));
            LOG.atInfo().addKeyValue("voicenotes.note.id", noteId).log("Note transcribed");
            return true;
        } catch (UnavailableException e) {
            int attempts = note.attempts() + 1;
            Instant next = Retries.next(attempts, clock.instant());
            notes.transcriptionFailed(noteId, next);
            metrics.transcriptionFailed(next == null);
            LOG.atWarn().addKeyValue("voicenotes.note.id", noteId).addKeyValue("voicenotes.attempts", attempts)
                    .log(next == null ? "Transcription given up" : "Transcription will be retried");
            return false;
        }
    }

    /** Suggests a theme from the owner's filing and the theme keywords; records it even when nothing fits. */
    private void classify(Note note) {
        ThemeClassifier classifier = new ThemeClassifier(themes.list(), notes.filed(HISTORY_SIZE).stream()
                .filter(n -> n.themeId() != null && n.text() != null)
                .map(n -> new ThemeClassifier.Example(Objects.requireNonNull(n.text()),
                        Objects.requireNonNull(n.themeId())))
                .toList());
        Optional<ThemeClassifier.Suggestion> suggestion =
                classifier.classify(note.text() == null ? "" : note.text());
        notes.suggest(note.id(), suggestion.map(ThemeClassifier.Suggestion::themeId).orElse(null),
                suggestion.map(s -> SuggestionSource.valueOf(s.source().name())).orElse(null));
        metrics.classified(suggestion.map(s -> s.source().name()).orElse("NONE"));
        LOG.atInfo().addKeyValue("voicenotes.note.id", note.id())
                .addKeyValue("voicenotes.suggestion.source", suggestion.map(s -> s.source().name()).orElse("NONE"))
                .log("Theme suggested");
    }

    /** Theme names: the words the owner is likely to say. */
    private String vocabulary() {
        return themes.active().stream().map(Theme::name).collect(Collectors.joining(", "));
    }

    /** Lets the note in progress finish within the graceful shutdown; an interrupted one is resumed at startup. */
    @PreDestroy
    void stop() throws InterruptedException {
        executor.shutdown();
        if (!executor.awaitTermination(20, TimeUnit.SECONDS)) {
            executor.shutdownNow();
        }
    }
}
