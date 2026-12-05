// Metrics of the background processing: transcription time and failures, origin of the theme suggestions.
package io.github.alexbosch3000.voicenotes.processing;

import io.github.alexbosch3000.voicenotes.shared.Telemetry;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.Timer;
import java.time.Duration;
import java.util.Locale;
import org.springframework.stereotype.Component;

@Component
class ProcessingMetrics {

    void transcribed(Duration duration) {
        Timer.builder(Telemetry.PREFIX + "transcription.duration").description("Time to transcribe one recording")
                .publishPercentileHistogram().register(Telemetry.registry()).record(duration);
    }

    void transcriptionFailed(boolean givenUp) {
        Counter.builder(Telemetry.PREFIX + "transcription.failures").description("Failed transcription attempts")
                .tag("given_up", String.valueOf(givenUp)).register(Telemetry.registry()).increment();
    }

    /** @param source HISTORY, RULE or NONE when nothing was suggested */
    void classified(String source) {
        Counter.builder(Telemetry.PREFIX + "classification").description("Theme suggestions by origin")
                .tag("source", source.toLowerCase(Locale.ROOT)).register(Telemetry.registry()).increment();
    }
}
