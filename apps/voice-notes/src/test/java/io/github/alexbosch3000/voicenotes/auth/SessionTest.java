// Setup, token login and logout, password change, login throttling and security headers.
package io.github.alexbosch3000.voicenotes.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.alexbosch3000.voicenotes.IntegrationTest;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;

class SessionTest extends IntegrationTest {

    @Test
    void setupCreatesTheOwnerOnlyOnce() throws Exception {
        String token = ownerToken();
        getJson(token, "/api/session")
                .andExpect(jsonPath("$.setupRequired").value(false))
                .andExpect(jsonPath("$.username").value("alex"));

        postJson(null, "/api/setup", """
                {"username":"intruder","password":"whatever-123"}""").andExpect(status().isConflict());
    }

    @Test
    void issuesPrefixedTokensThatLogoutRevokes() throws Exception {
        ownerToken();
        String token = login("alex", "correct-horse");
        assertThat(token).startsWith("vn_").hasSizeGreaterThan(40);
        getJson(token, "/api/themes").andExpect(status().isOk());

        postJson(token, "/api/auth/logout", "{}").andExpect(status().isNoContent());

        getJson(token, "/api/themes").andExpect(status().isUnauthorized());
        getJson(token, "/api/session").andExpect(jsonPath("$.username").doesNotExist());
    }

    @Test
    void changingThePasswordSignsEveryOtherDeviceOut() throws Exception {
        ownerToken();
        String other = login("alex", "correct-horse");
        String token = login("alex", "correct-horse");

        postJson(token, "/api/auth/password", """
                {"currentPassword":"wrong-password","newPassword":"another-horse"}""")
                .andExpect(status().isBadRequest());
        String renewed = read(postJson(token, "/api/auth/password", """
                {"currentPassword":"correct-horse","newPassword":"another-horse"}""")
                .andExpect(status().isOk()), "$.token");

        getJson(other, "/api/themes").andExpect(status().isUnauthorized());
        getJson(renewed, "/api/themes").andExpect(status().isOk());
        postJson(renewed, "/api/auth/password", """
                {"currentPassword":"another-horse","newPassword":"correct-horse"}""").andExpect(status().isOk());
    }

    @Test
    void rejectsWrongPasswordsThenThrottlesTheUsername() throws Exception {
        ownerToken();
        for (int i = 0; i < 5; i++) {
            postJson(null, "/api/auth/login", """
                    {"username":"guess","password":"wrong-password"}""")
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.detail").value("Identifiant ou mot de passe incorrect."));
        }
        postJson(null, "/api/auth/login", """
                {"username":"guess","password":"wrong-password"}""")
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists(HttpHeaders.RETRY_AFTER));
    }

    @Test
    void requiresATokenForTheApiOnly() throws Exception {
        mvc.perform(get("/api/notes")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/notes").header(HttpHeaders.AUTHORIZATION, "Bearer vn_unknown"))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/healthz")).andExpect(status().isOk());
        mvc.perform(get("/readyz")).andExpect(status().isOk());
    }

    @Test
    void allowsTheMicrophoneAndBlobRecordingsForThisOriginOnly() throws Exception {
        mvc.perform(get("/api/session"))
                .andExpect(header().string("Permissions-Policy", Matchers.containsString("microphone=(self)")))
                .andExpect(header().string("Content-Security-Policy",
                        Matchers.allOf(Matchers.containsString("media-src 'self' blob:"),
                                Matchers.containsString("worker-src 'self'"))));
    }
}
