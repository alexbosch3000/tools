// Replaces the transcription engine and the AI by scripted ones, so that tests need neither whisper.cpp nor Claude.
package io.github.alexbosch3000.voicenotes;

import io.github.alexbosch3000.voicenotes.assistant.Analysis;
import io.github.alexbosch3000.voicenotes.assistant.AssistantException;
import io.github.alexbosch3000.voicenotes.assistant.NoteAssistant;
import io.github.alexbosch3000.voicenotes.assistant.Outcome;
import io.github.alexbosch3000.voicenotes.shared.UnavailableException;
import io.github.alexbosch3000.voicenotes.transcription.SpeechToText;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import org.jspecify.annotations.Nullable;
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

    /** Answers every analysis with the configured answer, or fails with the configured outcome. */
    public static final class FakeNoteAssistant implements NoteAssistant {

        private static final Analysis NOTHING = new Analysis("", "", "", 0, "");

        private volatile Analysis analysis = NOTHING;
        private volatile @Nullable Outcome failure;
        private final List<Prompt> prompts = Collections.synchronizedList(new ArrayList<>());

        public void reset() {
            analysis = NOTHING;
            failure = null;
            prompts.clear();
        }

        public void answer(Analysis value) {
            analysis = value;
            failure = null;
        }

        public void fail(Outcome outcome) {
            failure = outcome;
        }

        /** Prompts received so far, in order. */
        public List<Prompt> prompts() {
            return List.copyOf(prompts);
        }

        @Override
        public Answer analyse(Prompt prompt) {
            prompts.add(prompt);
            Outcome outcome = failure;
            if (outcome != null) {
                throw new AssistantException(outcome, 10, 0, "req_fake", null);
            }
            return new Answer(analysis, 100, 20, "req_fake");
        }
    }

    @Bean
    @Primary
    FakeNoteAssistant fakeNoteAssistant() {
        return new FakeNoteAssistant();
    }

    @Bean
    @Primary
    FakeSpeechToText fakeSpeechToText() {
        return new FakeSpeechToText();
    }
}
