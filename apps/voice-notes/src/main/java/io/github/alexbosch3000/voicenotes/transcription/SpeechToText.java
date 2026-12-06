// Turns a recording into text. Implemented by the whisper.cpp client; replaced by a fake in tests.
package io.github.alexbosch3000.voicenotes.transcription;

import io.github.alexbosch3000.voicenotes.shared.UnavailableException;

public interface SpeechToText {

    /** Whether the engine answers; may be cached for a short while. */
    boolean available();

    /**
     * Transcript of a recording, possibly empty when nothing was said.
     *
     * @param prompt words the speaker is likely to use (theme names), to bias the vocabulary
     * @throws UnavailableException when the engine is not configured, down, too slow or fails on this file
     */
    String transcribe(byte[] audio, String contentType, String prompt);
}
