// From transcript to suggested theme to acceptance, including the recording samples replayed through the pipeline.
package io.github.alexbosch3000.voicenotes.processing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.alexbosch3000.voicenotes.IntegrationTest;
import io.github.alexbosch3000.voicenotes.Samples;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.Metrics;
import java.nio.file.Path;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import tools.jackson.databind.json.JsonMapper;

/**
 * Suggestions depend on every theme and filed note of the database, so this class starts on a database of
 * its own, empties it of notes and themes before each test and each sample, and leaves it empty for the
 * classes that share its context next.
 */
@DirtiesContext(classMode = DirtiesContext.ClassMode.BEFORE_CLASS)
class ClassificationFlowTest extends IntegrationTest {

    @Autowired
    private JdbcClient jdbc;

    @BeforeEach
    @AfterEach
    void emptyDatabase() {
        jdbc.sql("DELETE FROM note").update();
        jdbc.sql("DELETE FROM theme").update();
    }

    @Test
    void aTypedNoteGetsTheThemeOfItsKeywords_thenAcceptingFilesItThere() throws Exception {
        String token = ownerToken();
        long courses = theme(token, "Courses", "lait", "pain");
        theme(token, "Jardin", "potager");
        double before = classifications("rule");

        String id = captureText(token, "Racheter du lait");

        awaitNote(token, id, "$.suggestion.source", "RULE");
        getJson(token, "/api/notes/" + id).andExpect(jsonPath("$.suggestion.themeId").value(courses))
                .andExpect(jsonPath("$.status").value("INBOX"));
        assertThat(classifications("rule")).isEqualTo(before + 1);

        postJson(token, "/api/notes/" + id + "/accept", "{}").andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("FILED"))
                .andExpect(jsonPath("$.themeId").value(courses));
    }

    @Test
    void theOwnersFilingWinsOverKeywords() throws Exception {
        String token = ownerToken();
        theme(token, "Courses", "tomates");
        long jardin = theme(token, "Jardin");
        for (String text : new String[] {"Semer les tomates", "Tuteurer les tomates"}) {
            String filed = captureText(token, text);
            awaitNote(token, filed, "$.suggestion.source", "RULE");
            postJson(token, "/api/notes/" + filed + "/accept", "{\"themeId\":" + jardin + "}")
                    .andExpect(status().isOk());
        }

        String id = captureText(token, "Arroser les tomates");

        awaitNote(token, id, "$.suggestion.source", "HISTORY");
        getJson(token, "/api/notes/" + id).andExpect(jsonPath("$.suggestion.themeId").value(jardin));
    }

    @Test
    void aNoteMatchingNothingIsLeftForTheOwner() throws Exception {
        String token = ownerToken();
        theme(token, "Courses", "lait");
        double before = classifications("none");

        String id = captureText(token, "Appeler le plombier");

        for (int i = 0; i < 250 && read(getJson(token, "/api/notes/" + id), "$.suggestion") == null; i++) {
            Thread.sleep(20);
        }
        getJson(token, "/api/notes/" + id).andExpect(jsonPath("$.suggestion").isMap())
                .andExpect(jsonPath("$.suggestion.themeId").isEmpty());
        assertThat(classifications("none")).isEqualTo(before + 1);
        postJson(token, "/api/notes/" + id + "/accept", "{}").andExpect(status().isBadRequest());
    }

    @Test
    void aNoteFiledAtCaptureGetsNoSuggestion() throws Exception {
        String token = ownerToken();
        long courses = theme(token, "Courses", "lait");
        String id = UUID.randomUUID().toString();

        perform(token, MockMvcRequestBuilders.multipart("/api/notes").param("id", id)
                .param("capturedAt", NOW.toString()).param("text", "lait").param("themeId", String.valueOf(courses)))
                .andExpect(status().isCreated());

        getJson(token, "/api/notes/" + id).andExpect(jsonPath("$.status").value("FILED"))
                .andExpect(jsonPath("$.suggestion").isEmpty());
    }

    /** Each committed sample: its recorded transcript must lead to the theme its expected file names. */
    @TestFactory
    Stream<DynamicTest> samplesAreSortedIntoTheirTheme() {
        return Samples.recordings(Samples.ROOT).stream().map(sample -> DynamicTest.dynamicTest(
                sample.getFileName().toString(), () -> replay(sample)));
    }

    private void replay(Path sample) throws Exception {
        emptyDatabase();
        String token = ownerToken();
        Map<String, Long> themes = Map.of(
                "Courses", theme(token, "Courses", "lait", "pain", "acheter"),
                "Jardin", theme(token, "Jardin", "potager", "tondre", "arroser"),
                "Idées", theme(token, "Idées"));
        String expected = Samples.expected(sample).theme().orElseThrow(
                () -> new AssertionError(sample + ": no '# theme:' line in its expected file"));
        String transcript = JsonMapper.shared().readTree(Samples.read(Samples.sibling(sample, ".json")))
                .get("text").asString();
        stt.answer(transcript);
        String id = UUID.randomUUID().toString();
        String name = sample.getFileName().toString();

        perform(token, MockMvcRequestBuilders.multipart("/api/notes")
                .file(new MockMultipartFile("audio", name, "application/octet-stream", Samples.bytes(sample)))
                .param("id", id).param("capturedAt", NOW.toString()))
                .andExpect(status().isCreated());

        awaitStage(token, id, "TRANSCRIBED");
        awaitNote(token, id, "$.suggestion.themeId", themes.get(expected).intValue());
    }

    private static double classifications(String source) {
        Counter counter = Metrics.globalRegistry.find("voicenotes.classification").tag("source", source).counter();
        return counter == null ? 0 : counter.count();
    }
}
