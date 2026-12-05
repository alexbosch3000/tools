// Metrics of the AI: calls by feature and outcome, tokens, and calls the local steps or the settings avoided.
package io.github.alexbosch3000.voicenotes.assistant;

import io.github.alexbosch3000.voicenotes.shared.Telemetry;
import io.micrometer.core.instrument.Counter;
import java.util.Locale;
import java.util.Set;
import org.springframework.stereotype.Component;

@Component
class AiMetrics {

    void called(Set<AiFeature> features, Outcome outcome, long inputTokens, long outputTokens) {
        for (AiFeature feature : features) {
            Counter.builder(Telemetry.PREFIX + "ai.requests").description("AI calls by feature and outcome")
                    .tag("feature", lower(feature.name())).tag("outcome", lower(outcome.name()))
                    .register(Telemetry.registry()).increment();
        }
        tokens("input", inputTokens);
        tokens("output", outputTokens);
    }

    /** @param reason why a note was not sent: private, short, quota or classified_locally */
    void skipped(String reason) {
        Counter.builder(Telemetry.PREFIX + "ai.skipped").description("Notes not sent to the AI, by reason")
                .tag("reason", reason).register(Telemetry.registry()).increment();
    }

    private static void tokens(String direction, long count) {
        Counter.builder(Telemetry.PREFIX + "ai.tokens").description("Tokens of the AI calls").baseUnit("tokens")
                .tag("direction", direction).register(Telemetry.registry()).increment(count);
    }

    private static String lower(String name) {
        return name.toLowerCase(Locale.ROOT);
    }
}
