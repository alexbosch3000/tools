// Themes: creation with normalised keywords, unique names, ordering, and deletion that keeps the notes.
package io.github.alexbosch3000.voicenotes.themes;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.alexbosch3000.voicenotes.IntegrationTest;
import java.util.List;
import org.junit.jupiter.api.Test;

class ThemeFlowsTest extends IntegrationTest {

    @Test
    void keywordsAreTrimmedLowerCasedAndDeduplicated() throws Exception {
        String token = ownerToken();
        postJson(token, "/api/themes", """
                {"name":"Jardin","description":"Potager et arbres","keywords":[" Tomates","tomates","Taille, haie"],
                 "color":"#16a34a","archived":false}""")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.keywords[0]").value("tomates"))
                .andExpect(jsonPath("$.keywords[1]").value("taille haie"))
                .andExpect(jsonPath("$.keywords.length()").value(2));
    }

    @Test
    void namesAreUniqueWhateverTheCase() throws Exception {
        String token = ownerToken();
        theme(token, "Lectures");
        postJson(token, "/api/themes", """
                {"name":"lectures","description":"","keywords":[],"color":"#000000","archived":false}""")
                .andExpect(status().isConflict());
    }

    @Test
    void reorderPutsTheGivenThemesFirst() throws Exception {
        String token = ownerToken();
        long first = theme(token, "Premier");
        long second = theme(token, "Second");

        List<Number> ids = read(putJson(token, "/api/themes/order", "{\"ids\":[" + second + "," + first + "]}")
                .andExpect(status().isOk()), "$[*].id");

        assertThat(ids.stream().map(Number::longValue).toList()).startsWith(second, first);
    }

    @Test
    void deletingAThemeSendsItsNotesBackToTheInbox() throws Exception {
        String token = ownerToken();
        long theme = theme(token, "Temporaire");
        String note = captureText(token, "Une idée à classer");
        postJson(token, "/api/notes/" + note + "/accept", "{\"themeId\":" + theme + "}")
                .andExpect(jsonPath("$.status").value("FILED"));

        deleteJson(token, "/api/themes/" + theme).andExpect(status().isNoContent());

        getJson(token, "/api/notes/" + note)
                .andExpect(jsonPath("$.status").value("INBOX"))
                .andExpect(jsonPath("$.themeId").doesNotExist());
    }
}
