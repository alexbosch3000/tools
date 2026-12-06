// Application settings bound from the `app.*` properties, themselves fed by APP_* environment variables.
package io.github.alexbosch3000.voicenotes.shared;

import java.nio.file.Path;
import java.time.ZoneId;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * @param dataDir            directory holding the SQLite database
 * @param timeZone           zone of the owner, used by scheduled jobs and the daily AI quota
 * @param audioRetentionDays days a recording is kept once transcribed; 0 deletes it right away
 * @param maxAudioSeconds    longest recording the interface allows
 */
@ConfigurationProperties("app")
public record AppProperties(Path dataDir, ZoneId timeZone, int audioRetentionDays, int maxAudioSeconds) {

    public AppProperties {
        if (audioRetentionDays < 0) {
            throw new IllegalArgumentException("APP_AUDIO_RETENTION_DAYS must be 0 or more");
        }
        if (maxAudioSeconds < 10) {
            throw new IllegalArgumentException("APP_MAX_AUDIO_SECONDS must be 10 or more");
        }
    }
}
