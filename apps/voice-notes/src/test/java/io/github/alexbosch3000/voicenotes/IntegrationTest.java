// Base class of the HTTP-level tests: full application on a temporary SQLite file, fixed clock, MockMvc helpers.
package io.github.alexbosch3000.voicenotes;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import com.jayway.jsonpath.PathNotFoundException;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.time.ZoneId;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.AbstractMockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.MockMultipartHttpServletRequestBuilder;

@SpringBootTest
@AutoConfigureMockMvc
@Import({FixedClockConfig.class, FakeEngines.class})
public abstract class IntegrationTest {

    /** Tuesday 3 November 2026, 10:00 in Paris. */
    public static final Instant NOW = Instant.parse("2026-11-03T09:00:00Z");
    public static final ZoneId ZONE = ZoneId.of("Europe/Paris");

    /** The first bytes of a WebM file: enough for the format to be recognised. */
    public static final byte[] WEBM = {0x1A, 0x45, (byte) 0xDF, (byte) 0xA3, 0x01, 0x00, 0x00, 0x00};

    @Autowired
    protected MockMvc mvc;

    @Autowired
    protected FakeEngines.FakeSpeechToText stt;

    @Autowired
    protected FakeEngines.FakeNoteAssistant ai;

    @BeforeEach
    void resetEngines() {
        stt.reset();
        ai.reset();
    }

    /**
     * A fresh database file for the test context. Spring caches the context, so every test class
     * extending this one shares it: tests create their own data and never assume an empty database.
     */
    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) {
        try {
            Path dir = Files.createTempDirectory("voice-notes-test");
            registry.add("app.data-dir", dir::toString);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** Sets the instance up if needed and returns an access token of its owner. */
    protected String ownerToken() throws Exception {
        String state = mvc.perform(get("/api/session")).andReturn().getResponse().getContentAsString();
        if (JsonPath.<Boolean>read(state, "$.setupRequired")) {
            return read(send(null, post("/api/setup"), """
                    {"username":"alex","password":"correct-horse"}"""), "$.token");
        }
        return login("alex", "correct-horse");
    }

    protected String login(String username, String password) throws Exception {
        return read(send(null, post("/api/auth/login"), """
                {"username":"%s","password":"%s"}""".formatted(username, password)), "$.token");
    }

    /** Captures a typed note and returns its id. */
    protected String captureText(String token, String text) throws Exception {
        String id = UUID.randomUUID().toString();
        mvc.perform(authorized(multipart("/api/notes").param("id", id).param("capturedAt", NOW.toString())
                .param("text", text), token));
        return id;
    }

    /** Multipart capture request of a recording, with the given note id. */
    protected MockMultipartHttpServletRequestBuilder audioCapture(String id, byte[] audio) {
        MockMultipartHttpServletRequestBuilder request = multipart("/api/notes")
                .file(new MockMultipartFile("audio", "note.webm", "audio/webm", audio));
        request.param("id", id).param("capturedAt", NOW.toString());
        return request;
    }

    /** Creates a theme and returns its id. */
    protected long theme(String token, String name, String... keywords) throws Exception {
        String list = String.join("\",\"", keywords);
        return id(postJson(token, "/api/themes", """
                {"name":"%s","description":"","keywords":[%s],"color":"#2563eb","archived":false}"""
                .formatted(name, keywords.length == 0 ? "" : "\"" + list + "\"")));
    }

    /** Waits until the background processing has brought the note to the expected stage. */
    protected void awaitStage(String token, String id, String stage) throws Exception {
        awaitNote(token, id, "$.stage", stage);
    }

    /** Waits until a field of the note, read by a JSON path, has the expected value; a missing field waits. */
    protected void awaitNote(String token, String id, String path, Object expected) throws Exception {
        Object current = null;
        for (int i = 0; i < 250; i++) {
            try {
                current = read(getJson(token, "/api/notes/" + id), path);
            } catch (PathNotFoundException e) {
                current = null;
            }
            if (expected.equals(current)) {
                return;
            }
            Thread.sleep(20);
        }
        throw new AssertionError("Note " + id + ": " + path + " stayed " + current + " instead of " + expected);
    }

    protected ResultActions send(String token, MockHttpServletRequestBuilder request, String json) throws Exception {
        return mvc.perform(authorized(request, token).contentType(MediaType.APPLICATION_JSON).content(json));
    }

    protected <B extends AbstractMockHttpServletRequestBuilder<B>> ResultActions perform(String token, B request)
            throws Exception {
        return mvc.perform(authorized(request, token));
    }

    protected ResultActions getJson(String token, String url, Object... vars) throws Exception {
        return mvc.perform(authorized(get(url, vars), token));
    }

    protected ResultActions postJson(String token, String url, String json) throws Exception {
        return send(token, post(url), json);
    }

    protected ResultActions putJson(String token, String url, String json) throws Exception {
        return send(token, put(url), json);
    }

    protected ResultActions deleteJson(String token, String url) throws Exception {
        return mvc.perform(authorized(delete(url), token));
    }

    protected static <B extends AbstractMockHttpServletRequestBuilder<B>> B authorized(B request, String token) {
        if (token != null) {
            request.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
        }
        return request;
    }

    /** Reads the numeric id of a JSON response body. */
    protected static long id(ResultActions result) throws Exception {
        return ((Number) JsonPath.read(result.andReturn().getResponse().getContentAsString(), "$.id")).longValue();
    }

    protected static <T> T read(ResultActions result, String path) throws Exception {
        return JsonPath.read(result.andReturn().getResponse().getContentAsString(), path);
    }
}
