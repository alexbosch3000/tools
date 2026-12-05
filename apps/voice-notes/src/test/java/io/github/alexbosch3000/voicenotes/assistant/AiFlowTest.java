// The AI in the pipeline and on request: one call after the local steps, redaction, audit, quota, privacy.
package io.github.alexbosch3000.voicenotes.assistant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.alexbosch3000.voicenotes.IntegrationTest;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.Metrics;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.TestPropertySource;

/** Runs on a context and a database of its own, with the AI enabled and both features automatic. */
@TestPropertySource(properties = {"ai.enabled=true", "ai.clarify=auto", "ai.classify=auto", "ai.min-words=3",
    "ai.max-calls-per-day=5", "ai.api-key=test-key"})
class AiFlowTest extends IntegrationTest {

    @Autowired
    private JdbcClient jdbc;

    @BeforeEach
    void emptyDatabase() {
        jdbc.sql("DELETE FROM note").update();
        jdbc.sql("DELETE FROM theme").update();
        jdbc.sql("DELETE FROM ai_call").update();
    }

    @Test
    void aNoteSortedLocallyIsOnlyClarified_inOneCallAudited() throws Exception {
        String token = ownerToken();
        long courses = theme(token, "Courses", "lait");
        ai.answer(new Analysis("Lait", "Racheter du lait demain matin.", "Faire les courses.", 0, ""));

        String id = captureText(token, "euh racheter du lait demain matin");

        awaitNote(token, id, "$.suggestion.text", "Racheter du lait demain matin.");
        getJson(token, "/api/notes/" + id)
                .andExpect(jsonPath("$.suggestion.themeId").value(courses))
                .andExpect(jsonPath("$.suggestion.source").value("RULE"))
                .andExpect(jsonPath("$.suggestion.title").value("Lait"))
                .andExpect(jsonPath("$.suggestion.intent").value("Faire les courses."))
                .andExpect(jsonPath("$.text").value("euh racheter du lait demain matin"));
        assertThat(ai.prompts()).singleElement().satisfies(p -> assertThat(p.user())
                .startsWith("Requested tasks: clarify\n").doesNotContain("<themes>"));
        Map<String, Object> call = jdbc.sql("SELECT * FROM ai_call WHERE note_id = ?").param(id).query().singleRow();
        assertThat(call).containsEntry("trigger", "AUTO").containsEntry("features", "CLARIFY")
                .containsEntry("model", "claude-haiku-5-5").containsEntry("outcome", "OK")
                .containsEntry("request_id", "req_fake").containsEntry("input_tokens", 100);
    }

    @Test
    void whenNothingIsFoundLocallyTheAiSuggestsTheTheme_andAcceptingFilesItThere() throws Exception {
        String token = ownerToken();
        long bricolage = theme(token, "Bricolage");
        ai.answer(new Analysis("Porte", "Poncer puis repeindre la porte.", "Travaux.", bricolage, ""));

        String id = captureText(token, "poncer puis repeindre la porte");

        awaitNote(token, id, "$.suggestion.source", "AI");
        assertThat(ai.prompts().getLast().user()).contains("Requested tasks: clarify, classify")
                .contains("- id " + bricolage + ": Bricolage");
        postJson(token, "/api/notes/" + id + "/accept", """
                {"text":"Poncer puis repeindre la porte."}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.themeId").value(bricolage))
                .andExpect(jsonPath("$.text").value("Poncer puis repeindre la porte."))
                .andExpect(jsonPath("$.rawText").value("poncer puis repeindre la porte"));
    }

    @Test
    void personalDataNeverLeavesTheServer_andIsRestoredInTheSuggestion() throws Exception {
        String token = ownerToken();
        ai.answer(new Analysis("Plombier", "Rappeler le plombier au [TEL_1] rapidement.", "", 0, "Maison"));

        String id = captureText(token, "rappeler le plombier au 06 12 34 56 78 vite");

        awaitNote(token, id, "$.suggestion.text", "Rappeler le plombier au 06 12 34 56 78 rapidement.");
        getJson(token, "/api/notes/" + id).andExpect(jsonPath("$.suggestion.newTheme").value("Maison"));
        assertThat(ai.prompts().getLast().user()).contains("[TEL_1]").doesNotContain("06 12 34 56 78");
    }

    @Test
    void aPrivateNoteIsNeverSent() throws Exception {
        String token = ownerToken();
        String id = UUID.randomUUID().toString();
        perform(token, multipart("/api/notes").param("id", id).param("capturedAt", NOW.toString())
                .param("text", "mon code secret est quatre deux").param("noAi", "true"))
                .andExpect(status().isCreated());
        ai.answer(new Analysis("Suivante", "Note suivante, envoyée.", "", 0, ""));
        String next = captureText(token, "une note suivante bien envoyée");

        awaitNote(token, next, "$.suggestion.title", "Suivante");
        assertThat(ai.prompts()).hasSize(1).noneMatch(p -> p.user().contains("secret"));
        perform(token, post("/api/notes/" + id + "/ai")).andExpect(status().isConflict());
    }

    @Test
    void onRequestTheAiCanBeAskedAgain_aFailureAnswers503() throws Exception {
        String token = ownerToken();
        ai.fail(Outcome.UNAVAILABLE);
        String id = captureText(token, "trier les photos de vacances");
        awaitCalls(id, 1);

        perform(token, post("/api/notes/" + id + "/ai")).andExpect(status().isServiceUnavailable());

        ai.answer(new Analysis("Photos", "Trier les photos de vacances.", "Rangement.", 0, "Photos"));
        perform(token, post("/api/notes/" + id + "/ai")).andExpect(status().isOk())
                .andExpect(jsonPath("$.suggestion.title").value("Photos"));
        List<String> outcomes = jdbc.sql("SELECT trigger || ':' || outcome FROM ai_call WHERE note_id = ? ORDER BY id")
                .param(id).query(String.class).list();
        assertThat(outcomes).containsExactly("AUTO:UNAVAILABLE", "MANUAL:UNAVAILABLE", "MANUAL:OK");
    }

    @Test
    void theDailyQuotaStopsEveryCall() throws Exception {
        String token = ownerToken();
        for (int i = 0; i < 5; i++) {
            jdbc.sql("""
                    INSERT INTO ai_call (note_id, created_at, trigger, features, model, duration_ms, outcome)
                    VALUES ('x', '2026-11-03T08:30:00Z', 'AUTO', 'CLARIFY', 'm', 1, 'OK')""").update();
        }
        jdbc.sql("""
                INSERT INTO ai_call (note_id, created_at, trigger, features, model, duration_ms, outcome)
                VALUES ('x', '2026-11-02T22:59:00Z', 'AUTO', 'CLARIFY', 'm', 1, 'OK')""").update();
        double skipped = skippedForQuota();
        String id = captureText(token, "note sans appel aujourd'hui");
        for (int i = 0; i < 250 && skippedForQuota() == skipped; i++) {
            Thread.sleep(20);
        }
        assertThat(skippedForQuota()).isEqualTo(skipped + 1);

        perform(token, post("/api/notes/" + id + "/ai")).andExpect(status().isConflict());
        getJson(token, "/api/status")
                .andExpect(jsonPath("$.ai.enabled").value(true))
                .andExpect(jsonPath("$.ai.model").value("claude-haiku-5-5"))
                .andExpect(jsonPath("$.ai.clarify").value("AUTO"))
                .andExpect(jsonPath("$.ai.maxCallsPerDay").value(5))
                .andExpect(jsonPath("$.ai.callsToday").value(5));
        assertThat(ai.prompts()).isEmpty();
    }

    private static double skippedForQuota() {
        Counter counter = Metrics.globalRegistry.find("voicenotes.ai.skipped").tag("reason", "quota").counter();
        return counter == null ? 0 : counter.count();
    }

    private void awaitCalls(String noteId, int count) throws InterruptedException {
        for (int i = 0; i < 250; i++) {
            if (jdbc.sql("SELECT COUNT(*) FROM ai_call WHERE note_id = ?").param(noteId).query(Integer.class)
                    .single() >= count) {
                return;
            }
            Thread.sleep(20);
        }
        throw new AssertionError("Note " + noteId + ": fewer than " + count + " AI calls");
    }
}
