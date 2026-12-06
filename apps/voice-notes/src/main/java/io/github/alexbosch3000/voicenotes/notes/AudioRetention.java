// Deletes the recordings of transcribed notes once the retention period is over: the text is what is kept.
package io.github.alexbosch3000.voicenotes.notes;

import io.github.alexbosch3000.voicenotes.shared.AppProperties;
import java.time.Clock;
import java.time.Duration;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Recordings still waiting for, or failing, their transcription are kept whatever their age. */
@Component
class AudioRetention {

    private static final Logger LOG = LoggerFactory.getLogger(AudioRetention.class);

    private final NoteRepository notes;
    private final AppProperties properties;
    private final Clock clock;

    AudioRetention(NoteRepository notes, AppProperties properties, Clock clock) {
        this.notes = notes;
        this.properties = properties;
        this.clock = clock;
    }

    @Scheduled(cron = "0 15 * * * *", zone = "${app.time-zone}")
    @Transactional
    void purge() {
        int deleted = notes.deleteAudioOfTranscribedBefore(
                clock.instant().minus(Duration.ofDays(properties.audioRetentionDays())));
        if (deleted > 0) {
            LOG.atInfo().addKeyValue("voicenotes.audio.deleted", deleted).log("Recordings past retention deleted");
        }
    }
}
