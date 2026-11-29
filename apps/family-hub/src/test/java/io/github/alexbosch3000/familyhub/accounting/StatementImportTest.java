// Bank statement import over HTTP: proposals, import, idempotence, new categories, OCR stubbed, parents only.
package io.github.alexbosch3000.familyhub.accounting;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import io.github.alexbosch3000.familyhub.IntegrationTest;
import io.github.alexbosch3000.familyhub.Samples;
import io.github.alexbosch3000.familyhub.ocr.DocumentReader;
import io.github.alexbosch3000.familyhub.ocr.Layout;
import io.github.alexbosch3000.familyhub.ocr.TextLine;
import io.github.alexbosch3000.familyhub.ocr.Word;
import java.nio.file.Files;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

class StatementImportTest extends IntegrationTest {

    @MockitoBean
    private DocumentReader documents;

    private static String file(String name) throws Exception {
        return Base64.getEncoder().encodeToString(Files.readAllBytes(Samples.ROOT.resolve("statements/" + name)));
    }

    private long account(String token, String name) throws Exception {
        return id(postJson(token, "/api/accounting/accounts", """
                {"name":"%s","kind":"CHECKING","openingBalanceCents":0}""".formatted(name))
                .andExpect(status().isCreated()));
    }

    private String read(String token, long accountId, String fileName, String data) throws Exception {
        return postJson(token, "/api/accounting/imports/read", """
                {"file":{"fileName":"%s","data":"%s"},"accountId":%d}""".formatted(fileName, data, accountId))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    }

    /** The import body for every proposed line, with its suggested category or "divers"/"autres-revenus". */
    private static String importBody(long accountId, String proposal) {
        List<Map<String, Object>> lines = JsonPath.read(proposal, "$.lines");
        StringBuilder body = new StringBuilder("{\"accountId\":" + accountId + ",\"status\":\"APPROVED\",\"lines\":[");
        for (int i = 0; i < lines.size(); i++) {
            Map<String, Object> line = lines.get(i);
            Object category = line.get("categoryCode") != null ? line.get("categoryCode")
                    : "EXPENSE".equals(line.get("direction")) ? "divers" : "autres-revenus";
            body.append(i > 0 ? "," : "").append("""
                    {"day":"%s","label":"%s","amountCents":%s,"categoryCode":"%s","sourceRef":"%s"}""".formatted(
                    line.get("day"), line.get("label"), line.get("amountCents"), category, line.get("sourceRef")));
        }
        return body.append("]}").toString();
    }

    @Test
    void anOfxExportIsProposedWithCategoriesImportedOnceAndRecognisedAfterwards() throws Exception {
        String token = parentToken();
        long accountId = account(token, "Compte relevé OFX");

        String proposal = read(token, accountId, "releve.ofx", file("ca-export.ofx"));
        assertThat(JsonPath.<String>read(proposal, "$.format")).isEqualTo("OFX");
        assertThat(JsonPath.<List<Object>>read(proposal, "$.lines")).hasSize(5);
        assertThat(JsonPath.<String>read(proposal, "$.lines[0].categoryCode")).isEqualTo("courses");
        assertThat(JsonPath.<String>read(proposal, "$.lines[1].categoryCode")).isEqualTo("energie");
        assertThat(JsonPath.<String>read(proposal, "$.lines[4].categoryCode")).isEqualTo("allocations");
        assertThat(JsonPath.<String>read(proposal, "$.lines[0].sourceRef")).startsWith("ofx:" + accountId + ":");
        assertThat(JsonPath.<List<Boolean>>read(proposal, "$.lines[*].alreadyImported")).containsOnly(false);

        postJson(token, "/api/accounting/imports", importBody(accountId, proposal)).andExpect(status().isOk())
                .andExpect(jsonPath("$.created").value(5)).andExpect(jsonPath("$.skipped").value(0));
        String month = getJson(token, "/api/accounting/transactions?month=2026-11").andReturn().getResponse()
                .getContentAsString();
        List<Map<String, Object>> carrefour = JsonPath.read(month,
                "$[?(@.accountId == %d && @.amountCents == 4520)]".formatted(accountId));
        assertThat(carrefour).singleElement().satisfies(t -> {
            assertThat(t).containsEntry("sourceType", "IMPORT").containsEntry("status", "APPROVED");
            assertThat(t.get("label").toString()).contains("CARREFOUR MARKET");
        });

        String again = read(token, accountId, "releve.ofx", file("ca-export.ofx"));
        assertThat(JsonPath.<List<Boolean>>read(again, "$.lines[*].alreadyImported")).containsOnly(true);
        postJson(token, "/api/accounting/imports", importBody(accountId, again)).andExpect(status().isOk())
                .andExpect(jsonPath("$.created").value(0)).andExpect(jsonPath("$.skipped").value(5));
    }

    @Test
    void theSameCsvLinesInTwoAccountsAreKeptApartAndHandEnteredOnesFlagged() throws Exception {
        String token = parentToken();
        long first = account(token, "Compte CSV un");
        long second = account(token, "Compte CSV deux");

        String one = read(token, first, "releve.csv", file("ca-export.csv"));
        postJson(token, "/api/accounting/imports", importBody(first, one)).andExpect(status().isOk())
                .andExpect(jsonPath("$.created").value(5));
        String two = read(token, second, "releve.csv", file("ca-export.csv"));

        assertThat(JsonPath.<String>read(two, "$.format")).isEqualTo("CSV");
        assertThat(JsonPath.<List<Boolean>>read(two, "$.lines[*].alreadyImported")).containsOnly(false);
        assertThat(JsonPath.<List<Object>>read(two, "$.lines[*].possibleDuplicateId")).doesNotContainNull();
    }

    @Test
    void aNewCategoryIsCreatedOnceAndReused() throws Exception {
        String token = parentToken();
        long accountId = account(token, "Compte catégories");
        String body = """
                {"accountId":%d,"status":"PENDING","lines":[
                 {"day":"2026-10-01","label":"CB POTERIE","amountCents":1500,
                  "newCategory":{"name":"Poterie","direction":"EXPENSE","group":"WANTS"},"sourceRef":"line:poterie-1"},
                 {"day":"2026-10-02","label":"CB POTERIE","amountCents":2500,
                  "newCategory":{"name":"poterie","direction":"EXPENSE","group":"WANTS"},
                  "sourceRef":"line:poterie-2"}]}"""
                .formatted(accountId);

        postJson(token, "/api/accounting/imports", body).andExpect(status().isOk())
                .andExpect(jsonPath("$.created").value(2))
                .andExpect(jsonPath("$.categoriesCreated.length()").value(1))
                .andExpect(jsonPath("$.categoriesCreated[0].name").value("Poterie"));
        String month = getJson(token, "/api/accounting/transactions?month=2026-10").andReturn().getResponse()
                .getContentAsString();
        assertThat(JsonPath.<List<String>>read(month, "$[?(@.label == 'CB POTERIE')].status"))
                .containsExactly("PENDING", "PENDING");
    }

    @Test
    void aPhotoIsReadThroughTheOcrAsATable() throws Exception {
        String token = parentToken();
        long accountId = account(token, "Compte photo");
        when(documents.read(any(), eq(Layout.TABLE))).thenReturn(List.of(
                new TextLine(1, List.of(new Word("Relevé", 0, 60), new Word("30.11.2026", 70, 160))),
                new TextLine(1, List.of(new Word("12.11", 0, 50), new Word("CB", 60, 80),
                        new Word("PICARD", 90, 150), new Word("23,15", 400, 450)))));
        String jpeg = Base64.getEncoder().encodeToString(new byte[] {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 0});

        String proposal = read(token, accountId, "releve.jpg", jpeg);

        assertThat(JsonPath.<String>read(proposal, "$.format")).isEqualTo("PHOTO");
        assertThat(JsonPath.<Integer>read(proposal, "$.lines[0].amountCents")).isEqualTo(2315);
        assertThat(JsonPath.<String>read(proposal, "$.lines[0].day")).isEqualTo("2026-11-12");
    }

    @Test
    void unreadableFilesAndChildrenAreRefused() throws Exception {
        String token = parentToken();
        String garbage = Base64.getEncoder().encodeToString("rien à lire ici".getBytes());

        postJson(token, "/api/accounting/imports/read", """
                {"file":{"fileName":"x.txt","data":"%s"}}""".formatted(garbage)).andExpect(status().isBadRequest());
        postJson(childToken(), "/api/accounting/imports/read", """
                {"file":{"fileName":"x.txt","data":"%s"}}""".formatted(garbage)).andExpect(status().isForbidden());
        postJson(token, "/api/accounting/imports", """
                {"status":"PLANNED","lines":[{"day":"2026-10-01","label":"X","amountCents":1,
                 "categoryCode":"divers","sourceRef":"line:x"}]}""").andExpect(status().isBadRequest());
    }
}
