// Public API of the notes area: idempotent capture, listing, editing, filing and deletion of notes.
package io.github.alexbosch3000.voicenotes.notes;

import io.github.alexbosch3000.voicenotes.shared.AppProperties;
import io.github.alexbosch3000.voicenotes.shared.ConflictException;
import io.github.alexbosch3000.voicenotes.shared.InvalidRequestException;
import io.github.alexbosch3000.voicenotes.shared.NotFoundException;
import io.github.alexbosch3000.voicenotes.themes.ThemeService;
import io.opentelemetry.instrumentation.annotations.WithSpan;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class NoteService {

    private static final Logger LOG = LoggerFactory.getLogger(NoteService.class);
    static final int MAX_LIST = 500;

    private final NoteRepository repository;
    private final ThemeService themes;
    private final NoteMetrics metrics;
    private final AppProperties properties;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    NoteService(NoteRepository repository, ThemeService themes, NoteMetrics metrics, AppProperties properties,
            ApplicationEventPublisher events, Clock clock) {
        this.repository = repository;
        this.themes = themes;
        this.metrics = metrics;
        this.properties = properties;
        this.events = events;
        this.clock = clock;
    }

    /** A recording waiting for its transcript, as the transcription engine needs it. */
    public record PendingAudio(String noteId, String contentType, byte[] bytes) {
    }

    /**
     * A note as captured on the device: either a recording or typed text.
     *
     * @param themeId theme chosen at capture time: the note is filed there at once
     */
    public record Capture(String id, Instant capturedAt, @Nullable AudioUpload audio, @Nullable String text,
            @Nullable Long themeId, boolean noAi) {
    }

    /** @param created false when the note already existed: a replayed upload changes nothing */
    public record Captured(Note note, boolean created) {
    }

    /** Values the owner may change on a note. Filing requires a theme. */
    public record Edit(@Nullable String title, @Nullable String text, @Nullable Long themeId, NoteStatus status,
            boolean noAi) {
    }

    @Transactional
    @WithSpan
    public Captured capture(Capture capture) {
        Note existing = repository.findById(capture.id()).orElse(null);
        if (existing != null) {
            return new Captured(existing, false);
        }
        if ((capture.audio() == null) == (capture.text() == null || capture.text().isBlank())) {
            throw new InvalidRequestException("Envoyez soit un enregistrement, soit un texte.");
        }
        Long themeId = capture.themeId();
        if (themeId != null) {
            themes.get(themeId);
        }
        Instant now = clock.instant();
        Instant capturedAt = capture.capturedAt().isAfter(now) ? now : capture.capturedAt();
        NoteStatus status = themeId == null ? NoteStatus.INBOX : NoteStatus.FILED;
        Note note;
        if (capture.audio() != null) {
            note = new Note(capture.id(), NoteSource.AUDIO, capturedAt, Stage.RECEIVED, status, capture.noAi(),
                    null, null, null, themeId, true, 0, null, null);
            repository.insert(note, now);
            repository.insertAudio(capture.id(), capture.audio(), now);
            events.publishEvent(new NoteCaptured(capture.id()));
        } else {
            String text = capture.text().strip();
            note = new Note(capture.id(), NoteSource.TEXT, capturedAt, Stage.TRANSCRIBED, status, capture.noAi(),
                    text, text, NoteTitles.fromText(text), themeId, false, 0, null, null);
            repository.insert(note, now);
            if (status == NoteStatus.INBOX) {
                events.publishEvent(new NoteCaptured(capture.id()));
            }
        }
        metrics.captured(note.source());
        LOG.atInfo().addKeyValue("voicenotes.note.id", note.id()).addKeyValue("voicenotes.note.source", note.source())
                .log("Note captured");
        return new Captured(get(capture.id()), true);
    }

    public Note get(String id) {
        return find(id).orElseThrow(() -> new NotFoundException("Note introuvable."));
    }

    public Optional<Note> find(String id) {
        return repository.findById(id);
    }

    public List<Note> list(@Nullable NoteStatus status, @Nullable Long themeId, @Nullable String query) {
        return repository.find(status, themeId, query, MAX_LIST);
    }

    @Transactional
    public Note update(String id, Edit edit) {
        Note note = get(id);
        Long themeId = edit.themeId();
        if (themeId != null) {
            themes.get(themeId);
        }
        if (edit.status() == NoteStatus.FILED && themeId == null) {
            throw new InvalidRequestException("Choisissez un thème pour classer la note.");
        }
        String text = edit.text() == null || edit.text().isBlank() ? note.text() : edit.text().strip();
        String title = edit.title() == null || edit.title().isBlank() ? note.title() : edit.title().strip();
        repository.update(id, title, text, themeId, edit.status(), edit.noAi(), clock.instant());
        return get(id);
    }

    /**
     * Files the note: in the theme given, or else the one it already has, or else the suggested one, with
     * the title and text given when the owner corrected them.
     */
    @Transactional
    public Note accept(String id, @Nullable Long themeId, @Nullable String title, @Nullable String text) {
        Note note = get(id);
        Long target = themeId != null ? themeId : note.themeId();
        if (target == null && note.suggestion() != null) {
            target = note.suggestion().themeId();
        }
        if (target == null) {
            throw new InvalidRequestException("Choisissez un thème pour classer la note.");
        }
        return update(id, new Edit(title, text, target, NoteStatus.FILED, note.noAi()));
    }

    @Transactional
    public void delete(String id) {
        get(id);
        repository.delete(id);
    }

    /** Notes with a processing step due now: a transcription, or a suggestion for a note in the inbox. */
    public List<String> dueForProcessing() {
        return repository.findDue(clock.instant());
    }

    /** Notes the owner filed, most recent first: what the theme suggestions learn from. */
    public List<Note> filed(int limit) {
        return repository.find(NoteStatus.FILED, null, null, limit);
    }

    /** Records what the processing suggests for a note; a null theme records that nothing was found. */
    @Transactional
    public void suggest(String id, @Nullable Long themeId, @Nullable SuggestionSource source) {
        repository.saveSuggestion(id, themeId, themeId == null ? null : source, clock.instant());
    }

    /** Records the AI's theme for a note, or the new theme it proposes when none of the existing ones fits. */
    @Transactional
    public void suggestThemeByAi(String id, @Nullable Long themeId, @Nullable String newTheme) {
        repository.saveAiTheme(id, themeId, themeId == null ? newTheme : null, clock.instant());
    }

    /** Records the AI's title, clarified text and intent for a note, as a suggestion to accept. */
    @Transactional
    public void suggestClarification(String id, @Nullable String title, @Nullable String text,
            @Nullable String intent) {
        repository.saveAiClarification(id, title, text, intent, clock.instant());
    }

    /** The recording of a note still waiting for its transcript; empty otherwise. */
    public Optional<PendingAudio> pendingAudio(String id) {
        return repository.findById(id).filter(note -> note.stage() == Stage.RECEIVED)
                .flatMap(note -> repository.findAudio(id))
                .map(audio -> new PendingAudio(id, audio.contentType(), audio.bytes()));
    }

    /** Stores the transcript, never to be overwritten, and the recording too unless retention is zero. */
    @Transactional
    public void transcribed(String id, String transcript) {
        repository.recordTranscript(id, transcript, NoteTitles.fromText(transcript), clock.instant());
        if (properties.audioRetentionDays() == 0) {
            repository.deleteAudio(id);
        }
    }

    /** Counts a failed transcription: retried at {@code next}, or given up when it is null. */
    @Transactional
    public void transcriptionFailed(String id, @Nullable Instant next) {
        repository.recordFailure(id, next, clock.instant());
    }

    /** Hands a recording back for transcription, after the attempts were exhausted. */
    @Transactional
    public Note retryTranscription(String id) {
        Note note = get(id);
        if (note.stage() == Stage.TRANSCRIBED || !note.hasAudio()) {
            throw new ConflictException("Cette note n'a pas d'enregistrement à transcrire.");
        }
        repository.resetForRetry(id, clock.instant());
        events.publishEvent(new NoteCaptured(id));
        return get(id);
    }

    NoteRepository.Audio audio(String id) {
        get(id);
        return repository.findAudio(id)
                .orElseThrow(() -> new NotFoundException("L'enregistrement n'est plus conservé."));
    }
}
