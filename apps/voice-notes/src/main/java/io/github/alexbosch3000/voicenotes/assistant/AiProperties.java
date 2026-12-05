// Settings of the optional AI, bound from the ai.* properties (AI_* and ANTHROPIC_API_KEY* environment variables).
package io.github.alexbosch3000.voicenotes.assistant;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.Set;
import org.jspecify.annotations.Nullable;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * @param enabled        master switch: false creates no client and sends nothing
 * @param clarify        when the AI clarifies a note
 * @param classify       when the AI suggests a theme; automatically only when the local steps found none
 * @param model          Claude model id
 * @param effort         effort level: low, medium, high, xhigh or max
 * @param maxTokens      longest answer, thinking included
 * @param minWords       shorter notes are not sent automatically
 * @param maxCallsPerDay calls allowed per day in the owner's time zone, automatic and manual together
 * @param redact         replace e-mail addresses, phone numbers, IBANs and card numbers before sending
 * @param timeout        longest time one call may take
 * @param apiKey         Anthropic API key (ANTHROPIC_API_KEY); never logged
 * @param apiKeyFile     file holding the key (ANTHROPIC_API_KEY_FILE, a Docker secret); wins over apiKey
 */
@ConfigurationProperties("ai")
public record AiProperties(boolean enabled, AiMode clarify, AiMode classify, String model, String effort,
        int maxTokens, int minWords, int maxCallsPerDay, boolean redact, Duration timeout, @Nullable String apiKey,
        @Nullable String apiKeyFile) {

    private static final Set<String> EFFORTS = Set.of("low", "medium", "high", "xhigh", "max");

    public AiProperties {
        if (!EFFORTS.contains(effort)) {
            throw new IllegalArgumentException("AI_EFFORT must be one of " + EFFORTS);
        }
        if (maxTokens < 256) {
            throw new IllegalArgumentException("AI_MAX_TOKENS must be 256 or more");
        }
        if (minWords < 0 || maxCallsPerDay < 0) {
            throw new IllegalArgumentException("AI_MIN_WORDS and AI_MAX_CALLS_PER_DAY must be 0 or more");
        }
    }

    /** The API key, from the file when one is given; fails when AI is enabled without a key. */
    String resolveApiKey() {
        String key = apiKey;
        if (apiKeyFile != null && !apiKeyFile.isBlank()) {
            try {
                key = Files.readString(Path.of(apiKeyFile)).strip();
            } catch (IOException e) {
                throw new UncheckedIOException("ANTHROPIC_API_KEY_FILE cannot be read", e);
            }
        }
        if (key == null || key.isBlank()) {
            throw new IllegalStateException("AI_ENABLED=true needs ANTHROPIC_API_KEY or ANTHROPIC_API_KEY_FILE");
        }
        return key;
    }

    /** Keeps the key out of logs and error messages. */
    @Override
    public String toString() {
        return "AiProperties[enabled=" + enabled + ", clarify=" + clarify + ", classify=" + classify + ", model="
                + model + ", effort=" + effort + ", maxTokens=" + maxTokens + ", minWords=" + minWords
                + ", maxCallsPerDay=" + maxCallsPerDay + ", redact=" + redact + ", timeout=" + timeout + "]";
    }
}
