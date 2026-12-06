// Delays between transcription attempts, and giving up after the last one.
package io.github.alexbosch3000.voicenotes.processing;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import org.junit.jupiter.api.Test;

class RetriesTest {

    private static final Instant NOW = Instant.parse("2026-11-03T09:00:00Z");

    @Test
    void waitsLongerAfterEachFailure() {
        assertThat(Retries.next(1, NOW)).isEqualTo(Instant.parse("2026-11-03T09:01:00Z"));
        assertThat(Retries.next(2, NOW)).isEqualTo(Instant.parse("2026-11-03T09:05:00Z"));
        assertThat(Retries.next(5, NOW)).isEqualTo(Instant.parse("2026-11-03T12:00:00Z"));
    }

    @Test
    void givesUpAfterTheSixthAttempt() {
        assertThat(Retries.next(6, NOW)).isNull();
        assertThat(Retries.next(0, NOW)).isNull();
    }
}
