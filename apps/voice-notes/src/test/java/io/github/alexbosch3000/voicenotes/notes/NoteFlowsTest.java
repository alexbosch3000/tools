// Capture, replay, listing, editing, filing and deletion of notes over HTTP.
package io.github.alexbosch3000.voicenotes.notes;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.alexbosch3000.voicenotes.IntegrationTest;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class NoteFlowsTest extends IntegrationTest {

    @Test
    void replayingACaptureReturnsTheStoredNoteWithoutDuplicate() throws Exception {
        String token = ownerToken();
        String id = UUID.randomUUID().toString();

        perform(token, audioCapture(id, WEBM)).andExpect(status().isCreated())
                .andExpect(jsonPath("$.source").value("AUDIO"))
                .andExpect(jsonPath("$.stage").value("RECEIVED"))
                .andExpect(jsonPath("$.status").value("INBOX"))
                .andExpect(jsonPath("$.hasAudio").value(true));
        perform(token, audioCapture(id, WEBM)).andExpect(status().isOk()).andExpect(jsonPath("$.id").value(id));

        List<String> ids = read(getJson(token, "/api/notes?status=INBOX"), "$[?(@.id == '" + id + "')].id");
        assertThat(ids).hasSize(1);
    }

    @Test
    void servesTheRecordingWithItsDetectedType() throws Exception {
        String token = ownerToken();
        String id = UUID.randomUUID().toString();
        perform(token, audioCapture(id, WEBM));

        perform(token, get("/api/notes/" + id + "/audio")).andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "audio/webm"))
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")))
                .andExpect(content().bytes(WEBM));
    }

    @Test
    void aTypedNoteIsReadyAtOnceWithALocalTitle() throws Exception {
        String token = ownerToken();
        String id = captureText(token, "penser au cadeau de Camille. Budget 30 euros");

        getJson(token, "/api/notes/" + id)
                .andExpect(jsonPath("$.source").value("TEXT"))
                .andExpect(jsonPath("$.stage").value("TRANSCRIBED"))
                .andExpect(jsonPath("$.rawText").value("penser au cadeau de Camille. Budget 30 euros"))
                .andExpect(jsonPath("$.title").value("Penser au cadeau de Camille"));
    }

    @Test
    void refusesACaptureWithNeitherOrBothContents() throws Exception {
        String token = ownerToken();
        perform(token, multipart("/api/notes").param("id", UUID.randomUUID().toString())
                .param("capturedAt", NOW.toString())).andExpect(status().isBadRequest());
        perform(token, audioCapture(UUID.randomUUID().toString(), WEBM).param("text", "et du texte"))
                .andExpect(status().isBadRequest());
        perform(token, audioCapture("not-a-uuid", WEBM)).andExpect(status().isBadRequest());
        perform(token, audioCapture(UUID.randomUUID().toString(), "%PDF-1.7".getBytes()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Format audio non reconnu (WebM, Ogg, MP4 ou WAV attendu)."));
    }

    @Test
    void aThemeChosenAtCaptureFilesTheNoteAtOnce() throws Exception {
        String token = ownerToken();
        long theme = theme(token, "Courses");
        String id = UUID.randomUUID().toString();

        perform(token, audioCapture(id, WEBM).param("themeId", String.valueOf(theme)).param("noAi", "true"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("FILED"))
                .andExpect(jsonPath("$.themeId").value(theme))
                .andExpect(jsonPath("$.noAi").value(true));
    }

    @Test
    void acceptingFilesTheNoteWithTheCorrectionsGiven() throws Exception {
        String token = ownerToken();
        long theme = theme(token, "Idées");
        String id = captureText(token, "faire un apli pour les notes");

        postJson(token, "/api/notes/" + id + "/accept", "{}").andExpect(status().isBadRequest());
        postJson(token, "/api/notes/" + id + "/accept", """
                {"themeId":%d,"text":"Faire une appli pour les notes"}""".formatted(theme))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("FILED"))
                .andExpect(jsonPath("$.text").value("Faire une appli pour les notes"))
                .andExpect(jsonPath("$.rawText").value("faire un apli pour les notes"));

        List<String> filed = read(getJson(token, "/api/notes?themeId=" + theme), "$[*].id");
        assertThat(filed).containsExactly(id);
    }

    @Test
    void editsArchivesSearchesAndDeletes() throws Exception {
        String token = ownerToken();
        String id = captureText(token, "réserver le restaurant pour samedi");

        putJson(token, "/api/notes/" + id, """
                {"title":"Restaurant","status":"ARCHIVED","noAi":true}""")
                .andExpect(jsonPath("$.title").value("Restaurant"))
                .andExpect(jsonPath("$.status").value("ARCHIVED"))
                .andExpect(jsonPath("$.text").value("réserver le restaurant pour samedi"));
        putJson(token, "/api/notes/" + id, """
                {"status":"FILED","noAi":false}""").andExpect(status().isBadRequest());
        List<String> found = read(getJson(token, "/api/notes?q=RESTAURANT"), "$[*].id");
        assertThat(found).contains(id);

        deleteJson(token, "/api/notes/" + id).andExpect(status().isNoContent());
        getJson(token, "/api/notes/" + id).andExpect(status().isNotFound());
    }
}
