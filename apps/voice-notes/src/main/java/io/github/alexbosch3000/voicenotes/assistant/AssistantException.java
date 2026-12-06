// A call to the AI that gave no usable answer, with what it cost when the API answered.
package io.github.alexbosch3000.voicenotes.assistant;

import org.jspecify.annotations.Nullable;

public class AssistantException extends RuntimeException {

    private final Outcome outcome;
    private final long inputTokens;
    private final long outputTokens;
    private final @Nullable String requestId;

    public AssistantException(Outcome outcome, long inputTokens, long outputTokens, @Nullable String requestId,
            @Nullable Throwable cause) {
        super("AI call ended with " + outcome, cause);
        this.outcome = outcome;
        this.inputTokens = inputTokens;
        this.outputTokens = outputTokens;
        this.requestId = requestId;
    }

    public Outcome outcome() {
        return outcome;
    }

    public long inputTokens() {
        return inputTokens;
    }

    public long outputTokens() {
        return outputTokens;
    }

    public @Nullable String requestId() {
        return requestId;
    }
}
