// From capture to transcript in the background: success, engine down, retries, giving up and retry by hand.
package io.github.alexbosch3000.voicenotes.processing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.alexbosch3000.voicenotes.IntegrationTest;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;

class TranscriptionFlowTest extends IntegrationTest {

    @Autowired
    private ProcessingWorker worker;

    @Autowired
    private JdbcClient jdbc;

    @Test
    void aRecordingIsTranscribedInTheBackgroundWithTheThemesAsVocabulary() throws Exception {
        String token = ownerToken();
        theme(token, "Bricolage");
        stt.answer("poncer la porte du garage. Puis la repeindre");
        String id = UUID.randomUUID().toString();

        perform(token, audioCapture(id, WEBM)).andExpect(status().isCreated());

        awaitStage(token, id, "TRANSCRIBED");
        getJson(token, "/api/notes/" + id)
                .andExpect(jsonPath("$.rawText").value("poncer la porte du garage. Puis la repeindre"))
                .andExpect(jsonPath("$.text").value("poncer la porte du garage. Puis la repeindre"))
                .andExpect(jsonPath("$.title").value("Poncer la porte du garage"))
                .andExpect(jsonPath("$.hasAudio").value(true));
        assertThat(stt.prompts().getLast()).contains("Bricolage");
    }

    @Test
    void anUnavailableEngineLeavesTheNoteWaitingThenGivesUpAfterSixAttempts() throws Exception {
        String token = ownerToken();
        stt.down(true);
        String id = UUID.randomUUID().toString();

        perform(token, audioCapture(id, WEBM)).andExpect(status().isCreated());

        awaitNote(token, id, "$.attempts", 1);
        getJson(token, "/api/notes/" + id)
                .andExpect(jsonPath("$.stage").value("RECEIVED"))
                .andExpect(jsonPath("$.nextAttemptAt").value("2026-11-03T09:01:00Z"));

        jdbc.sql("UPDATE note SET attempts = 5, next_attempt_at = '2026-11-03T08:00:00Z' WHERE id = ?").param(id)
                .update();
        worker.pollDue();
        awaitStage(token, id, "FAILED");

        stt.down(false);
        perform(token, post("/api/notes/" + id + "/transcribe")).andExpect(status().isOk());
        awaitStage(token, id, "TRANSCRIBED");
    }

    @Test
    void aTypedNoteHasNothingToTranscribe() throws Exception {
        String token = ownerToken();
        String id = captureText(token, "rien à transcrire");

        perform(token, post("/api/notes/" + id + "/transcribe")).andExpect(status().isConflict());
    }

    @Test
    void theStatusTellsWhetherTheEngineAnswers() throws Exception {
        String token = ownerToken();
        getJson(token, "/api/status")
                .andExpect(jsonPath("$.transcription.configured").value(true))
                .andExpect(jsonPath("$.transcription.available").value(true))
                .andExpect(jsonPath("$.transcription.model").value("small-q5_1"))
                .andExpect(jsonPath("$.maxAudioSeconds").value(300));
        stt.down(true);
        getJson(token, "/api/status").andExpect(jsonPath("$.transcription.available").value(false));
    }
}
