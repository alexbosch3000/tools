// The AI that analyses a note: Claude in production, a scripted fake in tests.
package io.github.alexbosch3000.voicenotes.assistant;

import org.jspecify.annotations.Nullable;

public interface NoteAssistant {

    /** A prompt ready to send: fixed instructions, then the request with the data. */
    record Prompt(String system, String user) {
    }

    /** @param requestId Anthropic's id of the request, for the audit log */
    record Answer(Analysis analysis, long inputTokens, long outputTokens, @Nullable String requestId) {
    }

    /** @throws AssistantException when there is no usable answer */
    Answer analyse(Prompt prompt);
}
