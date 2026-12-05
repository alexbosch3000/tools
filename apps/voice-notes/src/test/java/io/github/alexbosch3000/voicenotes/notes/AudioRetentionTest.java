// Recordings of transcribed notes are deleted after the retention period; those still needed are kept.
package io.github.alexbosch3000.voicenotes.notes;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.alexbosch3000.voicenotes.IntegrationTest;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;

class AudioRetentionTest extends IntegrationTest {

    @Autowired
    private AudioRetention retention;

    @Autowired
    private JdbcClient jdbc;

    private void age(String id) {
        jdbc.sql("UPDATE note_audio SET created_at = '2026-10-01T09:00:00Z' WHERE note_id = ?").param(id).update();
    }

    @Test
    void deletesOldRecordingsOfTranscribedNotesOnly() throws Exception {
        String token = ownerToken();
        String transcribed = UUID.randomUUID().toString();
        perform(token, audioCapture(transcribed, WEBM));
        awaitStage(token, transcribed, "TRANSCRIBED");
        stt.down(true);
        String waiting = UUID.randomUUID().toString();
        perform(token, audioCapture(waiting, WEBM));
        awaitNote(token, waiting, "$.attempts", 1);
        age(transcribed);
        age(waiting);

        retention.purge();

        getJson(token, "/api/notes/" + transcribed).andExpect(jsonPath("$.hasAudio").value(false));
        perform(token, get("/api/notes/" + transcribed + "/audio")).andExpect(status().isNotFound());
        getJson(token, "/api/notes/" + waiting).andExpect(jsonPath("$.hasAudio").value(true));
    }
}
