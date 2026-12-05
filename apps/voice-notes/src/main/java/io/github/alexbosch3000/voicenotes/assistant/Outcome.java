// How a call to the AI ended, as recorded in the audit log and the metrics.
package io.github.alexbosch3000.voicenotes.assistant;

public enum Outcome {
    /** Answer used. */
    OK,
    /** Answer received but the clarification failed validation (a marker lost, too long): only the rest is used. */
    REJECTED,
    /** The model declined to answer. */
    REFUSED,
    /** The answer hit the token limit. */
    TRUNCATED,
    /** Rate limit, overload, server error or network failure, after the client's retries. */
    UNAVAILABLE,
    /** Any other error: invalid key, invalid request, unreadable answer. */
    ERROR
}
