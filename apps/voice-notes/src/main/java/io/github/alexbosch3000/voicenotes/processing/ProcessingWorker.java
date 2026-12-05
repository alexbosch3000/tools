// Background processing of captured notes, one at a time: transcription now, retried with growing delays.
package io.github.alexbosch3000.voicenotes.processing;

import io.github.alexbosch3000.voicenotes.notes.NoteCaptured;
import io.github.alexbosch3000.voicenotes.notes.NoteService;
import io.github.alexbosch3000.voicenotes.shared.UnavailableException;
import io.github.alexbosch3000.voicenotes.themes.Theme;
import io.github.alexbosch3000.voicenotes.themes.ThemeService;
import io.github.alexbosch3000.voicenotes.transcription.SpeechToText;
import io.opentelemetry.instrumentation.annotations.SpanAttribute;
import io.opentelemetry.instrumentation.annotations.WithSpan;
import jakarta.annotation.PreDestroy;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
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
 * queued twice.
 */
@Component
class ProcessingWorker {

    private static final Logger LOG = LoggerFactory.getLogger(ProcessingWorker.class);

    private final NoteService notes;
    private final ThemeService themes;
    private final SpeechToText stt;
    private final ProcessingMetrics metrics;
    private final Clock clock;
    private final ExecutorService executor =
            Executors.newSingleThreadExecutor(Thread.ofVirtual().name("note-processing").factory());
    private final Set<String> queued = ConcurrentHashMap.newKeySet();

    ProcessingWorker(NoteService notes, ThemeService themes, SpeechToText stt, ProcessingMetrics metrics,
            Clock clock) {
        this.notes = notes;
        this.themes = themes;
        this.stt = stt;
        this.metrics = metrics;
        this.clock = clock;
    }

    @EventListener(ApplicationReadyEvent.class)
    void resume() {
        notes.dueForTranscription().forEach(this::enqueue);
    }

    @Scheduled(initialDelay = 30, fixedDelay = 30, timeUnit = TimeUnit.SECONDS)
    void pollDue() {
        notes.dueForTranscription().forEach(this::enqueue);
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
        notes.pendingAudio(noteId).ifPresent(audio -> {
            Instant start = clock.instant();
            try {
                String transcript = stt.transcribe(audio.bytes(), audio.contentType(), vocabulary());
                notes.transcribed(noteId, transcript);
                metrics.transcribed(Duration.between(start, clock.instant()));
                LOG.atInfo().addKeyValue("voicenotes.note.id", noteId).log("Note transcribed");
            } catch (UnavailableException e) {
                int attempts = notes.get(noteId).attempts() + 1;
                Instant next = Retries.next(attempts, clock.instant());
                notes.transcriptionFailed(noteId, next);
                metrics.transcriptionFailed(next == null);
                LOG.atWarn().addKeyValue("voicenotes.note.id", noteId).addKeyValue("voicenotes.attempts", attempts)
                        .log(next == null ? "Transcription given up" : "Transcription will be retried");
            }
        });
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
