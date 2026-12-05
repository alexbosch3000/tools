// Replaces the transcription engine by a scripted one, so that HTTP tests need no whisper.cpp server.
package io.github.alexbosch3000.voicenotes;

import io.github.alexbosch3000.voicenotes.shared.UnavailableException;
import io.github.alexbosch3000.voicenotes.transcription.SpeechToText;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

@TestConfiguration(proxyBeanMethods = false)
public class FakeEngines {

    /** Transcribes every recording as the configured text, or fails while it is down. */
    public static final class FakeSpeechToText implements SpeechToText {

        private volatile String transcript = "texte transcrit";
        private volatile boolean down;
        private final List<String> prompts = Collections.synchronizedList(new ArrayList<>());

        public void reset() {
            transcript = "texte transcrit";
            down = false;
            prompts.clear();
        }

        public void answer(String text) {
            transcript = text;
        }

        public void down(boolean value) {
            down = value;
        }

        /** Prompts received so far, in order. */
        public List<String> prompts() {
            return List.copyOf(prompts);
        }

        @Override
        public boolean available() {
            return !down;
        }

        @Override
        public String transcribe(byte[] audio, String contentType, String prompt) {
            prompts.add(prompt);
            if (down) {
                throw new UnavailableException("Le moteur de transcription ne répond pas.");
            }
            return transcript;
        }
    }

    @Bean
    @Primary
    FakeSpeechToText fakeSpeechToText() {
        return new FakeSpeechToText();
    }
}
