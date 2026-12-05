// Public API of the notes area: idempotent capture, listing, editing, filing and deletion of notes.
package io.github.alexbosch3000.voicenotes.notes;

import io.github.alexbosch3000.voicenotes.shared.InvalidRequestException;
import io.github.alexbosch3000.voicenotes.shared.NotFoundException;
import io.github.alexbosch3000.voicenotes.themes.ThemeService;
import io.opentelemetry.instrumentation.annotations.WithSpan;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class NoteService {

    private static final Logger LOG = LoggerFactory.getLogger(NoteService.class);
    static final int MAX_LIST = 500;

    private final NoteRepository repository;
    private final ThemeService themes;
    private final NoteMetrics metrics;
    private final Clock clock;

    NoteService(NoteRepository repository, ThemeService themes, NoteMetrics metrics, Clock clock) {
        this.repository = repository;
        this.themes = themes;
        this.metrics = metrics;
        this.clock = clock;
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
                    null, null, null, themeId, true, 0);
            repository.insert(note, now);
            repository.insertAudio(capture.id(), capture.audio(), now);
        } else {
            String text = capture.text().strip();
            note = new Note(capture.id(), NoteSource.TEXT, capturedAt, Stage.TRANSCRIBED, status, capture.noAi(),
                    text, text, NoteTitles.fromText(text), themeId, false, 0);
            repository.insert(note, now);
        }
        metrics.captured(note.source());
        LOG.atInfo().addKeyValue("voicenotes.note.id", note.id()).addKeyValue("voicenotes.note.source", note.source())
                .log("Note captured");
        return new Captured(get(capture.id()), true);
    }

    public Note get(String id) {
        return repository.findById(id).orElseThrow(() -> new NotFoundException("Note introuvable."));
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
     * Files the note: in the theme given, or the one it already has, with the title and text given when
     * the owner corrected them.
     */
    @Transactional
    public Note accept(String id, @Nullable Long themeId, @Nullable String title, @Nullable String text) {
        Note note = get(id);
        Long target = themeId != null ? themeId : note.themeId();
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

    NoteRepository.Audio audio(String id) {
        get(id);
        return repository.findAudio(id)
                .orElseThrow(() -> new NotFoundException("L'enregistrement n'est plus conservé."));
    }
}
