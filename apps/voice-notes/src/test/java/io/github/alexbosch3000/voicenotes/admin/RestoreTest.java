// Restore of a database backup by the owner: the data comes back, garbage is refused, devices are signed out.
package io.github.alexbosch3000.voicenotes.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.alexbosch3000.voicenotes.IntegrationTest;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;

class RestoreTest extends IntegrationTest {

    private ResultActions upload(String token, String url, byte[] bytes) throws Exception {
        var request = post(url).contentType(MediaType.APPLICATION_OCTET_STREAM).content(bytes);
        return mvc.perform(token == null ? request : request.header(HttpHeaders.AUTHORIZATION, "Bearer " + token));
    }

    @Test
    void aBackupBringsBackTheDataItWasTakenWithAndSignsEveryoneOut() throws Exception {
        String token = ownerToken();
        byte[] backup = getJson(token, "/api/admin/backup").andExpect(status().isOk()).andReturn().getResponse()
                .getContentAsByteArray();
        String later = captureText(token, "Note prise après la sauvegarde");

        upload(token, "/api/admin/restore", backup).andExpect(status().isNoContent());

        getJson(token, "/api/notes").andExpect(status().isUnauthorized());
        String again = login("alex", "correct-horse");
        List<String> ids = read(getJson(again, "/api/notes"), "$[?(@.id == '" + later + "')].id");
        assertThat(ids).isEmpty();
    }

    @Test
    void aFileThatIsNotABackupIsRefused() throws Exception {
        String token = ownerToken();

        upload(token, "/api/admin/restore", "not a database".getBytes(StandardCharsets.UTF_8))
                .andExpect(status().isBadRequest());
        getJson(token, "/api/notes").andExpect(status().isOk());
    }

    @Test
    void restoringWithoutSigningInIsRefusedOnceTheInstanceIsSetUp() throws Exception {
        ownerToken();

        upload(null, "/api/setup/restore", new byte[] {1}).andExpect(status().isConflict());
        upload(null, "/api/admin/restore", new byte[] {1}).andExpect(status().isUnauthorized());
    }
}
