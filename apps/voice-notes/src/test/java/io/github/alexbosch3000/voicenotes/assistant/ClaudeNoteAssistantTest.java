// The Claude client against a local stand-in of the Messages API: request sent, answer read, failures classified.
package io.github.alexbosch3000.voicenotes.assistant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

class ClaudeNoteAssistantTest {

    private static final AiProperties SETTINGS = new AiProperties(true, AiMode.AUTO, AiMode.AUTO,
            "claude-haiku-5-5", "low", 2048, 8, 50, true, Duration.ofSeconds(5), "test-key", null);
    private static final NoteAssistant.Prompt PROMPT = new NoteAssistant.Prompt("instructions", "<note>x</note>");

    private HttpServer server;
    private final AtomicReference<String> request = new AtomicReference<>();
    private final AtomicReference<String> authorization = new AtomicReference<>();
    private volatile int status;
    private volatile String body;
    private ClaudeNoteAssistant assistant;

    @BeforeEach
    void start() throws IOException {
        server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        server.createContext("/v1/messages", exchange -> {
            request.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            authorization.set(exchange.getRequestHeaders().getFirst("Authorization"));
            byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.getResponseHeaders().add("request-id", "req_011");
            exchange.sendResponseHeaders(status, bytes.length);
            exchange.getResponseBody().write(bytes);
            exchange.close();
        });
        server.start();
        assistant = new ClaudeNoteAssistant(SETTINGS, "http://127.0.0.1:" + server.getAddress().getPort());
    }

    @AfterEach
    void stop() {
        assistant.close();
        server.stop(0);
    }

    private static String message(String stopReason, String text) {
        return """
                {"id":"msg_01","type":"message","role":"assistant","model":"claude-haiku-5-5",
                 "content":[{"type":"text","text":%s}],"stop_reason":"%s","stop_sequence":null,
                 "usage":{"input_tokens":120,"output_tokens":45}}"""
                .formatted(JsonMapper.shared().writeValueAsString(text), stopReason);
    }

    @Test
    void sendsTheModelEffortAndSchema_andReadsTheStructuredAnswer() {
        status = 200;
        body = message("end_turn", """
                {"title":"Courses","clarifiedText":"Acheter du lait.","intent":"Faire les courses.",
                 "themeId":3,"newTheme":""}""");

        NoteAssistant.Answer answer = assistant.analyse(PROMPT);

        assertThat(answer).isEqualTo(new NoteAssistant.Answer(
                new Analysis("Courses", "Acheter du lait.", "Faire les courses.", 3, ""), 120, 45, "req_011"));
        JsonNode sent = JsonMapper.shared().readTree(request.get());
        assertThat(sent.get("model").asString()).isEqualTo("claude-haiku-5-5");
        assertThat(sent.get("max_tokens").asInt()).isEqualTo(2048);
        assertThat(sent.get("system").asString()).isEqualTo("instructions");
        assertThat(sent.at("/messages/0/content").asString()).isEqualTo("<note>x</note>");
        assertThat(sent.at("/output_config/effort").asString()).isEqualTo("low");
        assertThat(sent.at("/output_config/format/type").asString()).isEqualTo("json_schema");
        assertThat(sent.at("/output_config/format/schema/properties").propertyNames())
                .containsExactlyInAnyOrder("title", "clarifiedText", "intent", "themeId", "newTheme");
        assertThat(sent.has("stream")).isFalse();
        assertThat(authorization.get()).isEqualTo("Bearer test-key");
    }

    @Test
    void aRefusalOrATruncatedAnswerIsNotUsed() {
        status = 200;
        body = message("refusal", "");
        assertThatThrownBy(() -> assistant.analyse(PROMPT)).isInstanceOfSatisfying(AssistantException.class, e -> {
            assertThat(e.outcome()).isEqualTo(Outcome.REFUSED);
            assertThat(e.inputTokens()).isEqualTo(120);
            assertThat(e.requestId()).isEqualTo("req_011");
        });

        body = message("max_tokens", "{\"title\":");
        assertThatThrownBy(() -> assistant.analyse(PROMPT)).isInstanceOfSatisfying(AssistantException.class,
                e -> assertThat(e.outcome()).isEqualTo(Outcome.TRUNCATED));
    }

    @Test
    void anUnreadableAnswerOrARejectedRequestIsAnError() {
        status = 200;
        body = message("end_turn", "pas du JSON");
        assertThatThrownBy(() -> assistant.analyse(PROMPT)).isInstanceOfSatisfying(AssistantException.class,
                e -> assertThat(e.outcome()).isEqualTo(Outcome.ERROR));

        status = 401;
        body = """
                {"type":"error","error":{"type":"authentication_error","message":"invalid x-api-key"}}""";
        assertThatThrownBy(() -> assistant.analyse(PROMPT)).isInstanceOfSatisfying(AssistantException.class, e -> {
            assertThat(e.outcome()).isEqualTo(Outcome.ERROR);
            assertThat(e.requestId()).isEqualTo("req_011");
        });
    }

    @Test
    void enablingTheAiWithoutAKeyFailsAtStartup() {
        AiProperties noKey = new AiProperties(true, AiMode.AUTO, AiMode.AUTO, "claude-haiku-5-5", "low", 2048, 8,
                50, true, Duration.ofSeconds(5), "", null);

        assertThatThrownBy(() -> new ClaudeNoteAssistant(noKey, null)).isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("ANTHROPIC_API_KEY");
        assertThat(SETTINGS.toString()).doesNotContain("test-key");
    }
}
