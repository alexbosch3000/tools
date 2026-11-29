// Import of shopping lists from a photo or pasted text, with the OCR engine replaced by a stub.
package io.github.alexbosch3000.familyhub.shopping;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import io.github.alexbosch3000.familyhub.IntegrationTest;
import io.github.alexbosch3000.familyhub.ocr.DocumentReader;
import io.github.alexbosch3000.familyhub.ocr.Layout;
import io.github.alexbosch3000.familyhub.ocr.TextLine;
import io.github.alexbosch3000.familyhub.ocr.Word;
import io.github.alexbosch3000.familyhub.shared.UnavailableException;
import java.util.Base64;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

class ShoppingImportTest extends IntegrationTest {

    private static final String JPEG = Base64.getEncoder().encodeToString(
            new byte[] {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 0, 0});

    @MockitoBean
    private DocumentReader documents;

    private static TextLine line(String... words) {
        return new TextLine(1, java.util.Arrays.stream(words).map(w -> new Word(w, 0, 10)).toList());
    }

    private long itemId(String token, String name) throws Exception {
        List<Number> ids = read(getJson(token, "/api/items?q={q}", name), "$[?(@.name == '" + name + "')].id");
        return ids.getFirst().longValue();
    }

    @Test
    void aPhotoIsReadIntoProposalsMatchedToTheCatalog() throws Exception {
        when(documents.read(any(), any())).thenReturn(List.of(line("2", "kg", "pommes"), line("lait")));

        String body = postJson(parentToken(), "/api/shopping/imports/read", """
                {"photo":{"fileName":"liste.jpg","data":"%s"}}""".formatted(JPEG))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("Pommes"))
                .andExpect(jsonPath("$[0].quantity").value(2))
                .andExpect(jsonPath("$[0].unit").value("KG"))
                .andExpect(jsonPath("$[1].name").value("Lait"))
                .andExpect(jsonPath("$[1].unit").value("L"))
                .andReturn().getResponse().getContentAsString();
        assertThat(JsonPath.<List<Object>>read(body, "$[*].itemId")).doesNotContainNull();
        verify(documents).read(any(), org.mockito.ArgumentMatchers.eq(Layout.LIST));
    }

    @Test
    void pastedTextIsReadWithoutOcr() throws Exception {
        postJson(parentToken(), "/api/shopping/imports/read", """
                {"text":"- Beurre 250g\\nproduit inconnu de test"}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("Beurre"))
                .andExpect(jsonPath("$[0].quantity").value(250))
                .andExpect(jsonPath("$[1].itemId").doesNotExist())
                .andExpect(jsonPath("$[1].newItem.name").value("Produit inconnu de test"));
        verify(documents, never()).read(any(), any());
    }

    @Test
    void importAddsExistingAndNewItemsToTheList() throws Exception {
        String token = parentToken();
        long milk = itemId(token, "Lait");
        long listId = id(postJson(token, "/api/shopping/lists", "{\"name\":\"Liste importée\"}")
                .andExpect(status().isCreated()));

        postJson(token, "/api/shopping/lists/" + listId + "/import", """
                {"lines":[
                  {"itemId":%d,"quantity":2,"unit":"L"},
                  {"newItem":{"name":"Pain bretzel importé","kind":"GOODS","storeType":"BAKERY","aisle":"BAKERY",
                   "unit":"PIECE"},"quantity":3,"unit":"PIECE"}]}""".formatted(milk))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rows.length()").value(2));

        getJson(token, "/api/items?q={q}", "Pain bretzel importé").andExpect(jsonPath("$[0].aisle").value("BAKERY"));
    }

    @Test
    void aLineNeedsExactlyOneItem() throws Exception {
        String token = parentToken();
        long listId = id(postJson(token, "/api/shopping/lists", "{\"name\":\"Ligne ambiguë\"}")
                .andExpect(status().isCreated()));

        postJson(token, "/api/shopping/lists/" + listId + "/import", """
                {"lines":[{"quantity":1,"unit":"PIECE"}]}""").andExpect(status().isBadRequest());
    }

    @Test
    void invalidBase64IsRefused() throws Exception {
        postJson(parentToken(), "/api/shopping/imports/read", """
                {"photo":{"fileName":"liste.jpg","data":"pas du base64 !"}}""").andExpect(status().isBadRequest());
    }

    @Test
    void aMissingOcrEngineAnswers503() throws Exception {
        when(documents.read(any(), any())).thenThrow(new UnavailableException("Tesseract absent."));

        postJson(parentToken(), "/api/shopping/imports/read", """
                {"photo":{"fileName":"liste.jpg","data":"%s"}}""".formatted(JPEG))
                .andExpect(status().isServiceUnavailable());
    }
}
