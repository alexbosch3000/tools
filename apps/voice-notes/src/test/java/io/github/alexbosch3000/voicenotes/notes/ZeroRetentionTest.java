// With APP_AUDIO_RETENTION_DAYS=0, a recording is deleted as soon as its transcript is stored.
package io.github.alexbosch3000.voicenotes.notes;

import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;

import io.github.alexbosch3000.voicenotes.IntegrationTest;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

@TestPropertySource(properties = "app.audio-retention-days=0")
class ZeroRetentionTest extends IntegrationTest {

    @Test
    void deletesTheRecordingOnceTranscribed() throws Exception {
        String token = ownerToken();
        String id = UUID.randomUUID().toString();
        perform(token, audioCapture(id, WEBM));

        awaitStage(token, id, "TRANSCRIBED");

        getJson(token, "/api/notes/" + id).andExpect(jsonPath("$.hasAudio").value(false))
                .andExpect(jsonPath("$.rawText").value("texte transcrit"));
    }
}
