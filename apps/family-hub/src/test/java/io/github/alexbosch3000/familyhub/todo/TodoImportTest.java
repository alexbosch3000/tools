// Import of to-do lists from a photo or pasted text, with the OCR engine replaced by a stub.
package io.github.alexbosch3000.familyhub.todo;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.alexbosch3000.familyhub.IntegrationTest;
import io.github.alexbosch3000.familyhub.ocr.DocumentReader;
import io.github.alexbosch3000.familyhub.ocr.Layout;
import io.github.alexbosch3000.familyhub.ocr.TextLine;
import io.github.alexbosch3000.familyhub.ocr.Word;
import java.util.Base64;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

class TodoImportTest extends IntegrationTest {

    private static final String JPEG = Base64.getEncoder().encodeToString(
            new byte[] {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 0, 0});

    @MockitoBean
    private DocumentReader documents;

    private long newList(String token, String name) throws Exception {
        return id(postJson(token, "/api/todo/lists", "{\"name\":\"%s\"}".formatted(name))
                .andExpect(status().isCreated()));
    }

    @Test
    void aPhotoIsReadIntoProposedTasks() throws Exception {
        when(documents.read(any(), eq(Layout.LIST))).thenReturn(List.of(
                new TextLine(1, List.of(new Word("Payer", 0, 50), new Word("la", 60, 70), new Word("cantine", 80, 150),
                        new Word("!", 160, 165))),
                new TextLine(1, List.of(new Word("[x]", 0, 20), new Word("fait", 30, 60)))));

        postJson(parentToken(), "/api/todo/imports/read", """
                {"photo":{"fileName":"liste.jpg","data":"%s"}}""".formatted(JPEG))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].title").value("Payer la cantine"))
                .andExpect(jsonPath("$[0].priority").value("HIGH"));
    }

    @Test
    void pastedTextIsReadWithoutOcrRelativeToTheFamilysToday() throws Exception {
        postJson(parentToken(), "/api/todo/imports/read", """
                {"text":"- Appeler le dentiste avant le 12/11\\ndemain : sortir les poubelles"}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].title").value("Appeler le dentiste"))
                .andExpect(jsonPath("$[0].dueAt").value("2026-11-12T18:00:00"))
                .andExpect(jsonPath("$[1].dueAt").value("2026-11-04T18:00:00"));
        verify(documents, never()).read(any(), any());
    }

    @Test
    void importAddsTheTasksToTheListWithTheirDatesAndPriorities() throws Exception {
        String token = parentToken();
        long listId = newList(token, "Liste importée de tâches");

        postJson(token, "/api/todo/lists/" + listId + "/import", """
                {"tasks":[{"title":"Appeler le dentiste","dueAt":"2026-11-12T18:00","priority":"HIGH"},
                          {"title":"Acheter des timbres"}]}""")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.length()").value(2));

        getJson(token, "/api/todo/items?listId=" + listId)
                .andExpect(jsonPath("$[0].title").value("Appeler le dentiste"))
                .andExpect(jsonPath("$[0].priority").value("HIGH"))
                .andExpect(jsonPath("$[0].dueAt").value("2026-11-12T18:00:00"))
                .andExpect(jsonPath("$[1].priority").value("NORMAL"));
    }

    @Test
    void anUnknownAssigneeOrAnEmptyImportIsRefusedAndNothingIsAdded() throws Exception {
        String token = parentToken();
        long listId = newList(token, "Import refusé");

        postJson(token, "/api/todo/lists/" + listId + "/import", """
                {"tasks":[{"title":"Valide"},{"title":"Pour personne","assigneeId":999999}]}""")
                .andExpect(status().isBadRequest());
        postJson(token, "/api/todo/lists/" + listId + "/import", "{\"tasks\":[]}").andExpect(status().isBadRequest());
        getJson(token, "/api/todo/items?listId=" + listId).andExpect(jsonPath("$.length()").value(0));
    }
}
