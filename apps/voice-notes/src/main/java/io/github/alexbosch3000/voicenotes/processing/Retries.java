// When to try a transcription again: growing delays, then giving up so that the owner decides.
package io.github.alexbosch3000.voicenotes.processing;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * An engine that is down for a reboot comes back within minutes; one that stays down for hours needs
 * someone. Six attempts over about four hours cover the first case without retrying forever.
 */
final class Retries {

    static final List<Duration> DELAYS = List.of(Duration.ofMinutes(1), Duration.ofMinutes(5),
            Duration.ofMinutes(15), Duration.ofHours(1), Duration.ofHours(3));

    private Retries() {
    }

    /**
     * @param failedAttempts attempts already made, the one that just failed included
     * @return when to try again, or null to give up
     */
    static @Nullable Instant next(int failedAttempts, Instant now) {
        if (failedAttempts < 1 || failedAttempts > DELAYS.size()) {
            return null;
        }
        return now.plus(DELAYS.get(failedAttempts - 1));
    }
}
