// The whisper.cpp client against a mock server: request sent, answers recorded from the engine, failures.
package io.github.alexbosch3000.voicenotes.transcription;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import io.github.alexbosch3000.voicenotes.Samples;
import io.github.alexbosch3000.voicenotes.notes.AudioUpload;
import io.github.alexbosch3000.voicenotes.shared.UnavailableException;
import java.net.URI;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Map;
import java.util.stream.Stream;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestFactory;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class WhisperCppClientTest {

    private static final SttProperties PROPERTIES =
            new SttProperties(URI.create("http://whisper:8080"), Duration.ofSeconds(5), "small-q5_1");
    private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-11-03T09:00:00Z"), ZoneOffset.UTC);

    private final RestClient.Builder builder = RestClient.builder();
    private final MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
    private final WhisperCppClient client = new WhisperCppClient(PROPERTIES, builder, CLOCK);

    @Test
    void sendsTheRecordingWithADeterministicDecodingAndTheVocabulary() {
        server.expect(requestTo("http://whisper:8080/inference")).andExpect(method(HttpMethod.POST))
                .andExpect(content().multipartDataContains(Map.of(
                        "response_format", "json", "temperature", "0", "prompt", "Courses, Jardin")))
                .andRespond(withSuccess("{\"text\":\" Bonjour.\"}", MediaType.APPLICATION_JSON));

        assertThat(client.transcribe(new byte[] {1, 2}, "audio/webm", "Courses, Jardin")).isEqualTo("Bonjour.");
        server.verify();
    }

    @Test
    void anEngineErrorOrOutageIsReportedAsUnavailable() {
        server.expect(requestTo("http://whisper:8080/inference"))
                .andRespond(withSuccess("{\"error\":\"failed to read audio data\"}", MediaType.APPLICATION_JSON));
        assertThatThrownBy(() -> client.transcribe(new byte[] {1}, "audio/ogg", ""))
                .isInstanceOf(UnavailableException.class);

        server.reset();
        server.expect(requestTo("http://whisper:8080/inference")).andRespond(withServerError());
        assertThatThrownBy(() -> client.transcribe(new byte[] {1}, "audio/ogg", ""))
                .isInstanceOf(UnavailableException.class).hasMessageContaining("ne répond pas");
        assertThat(client.available()).as("the failure is remembered by the probe").isFalse();
    }

    @Test
    void probesTheHealthEndpointOnceForAWhile() {
        server.expect(requestTo("http://whisper:8080/health")).andRespond(withSuccess());

        assertThat(client.available()).isTrue();
        assertThat(client.available()).isTrue();
        server.verify();
    }

    @Test
    void withoutUrlNothingIsCalled() {
        WhisperCppClient unconfigured = new WhisperCppClient(new SttProperties(null, Duration.ofSeconds(5), "x"),
                RestClient.builder(), CLOCK);

        assertThat(unconfigured.available()).isFalse();
        assertThatThrownBy(() -> unconfigured.transcribe(new byte[] {1}, "audio/ogg", ""))
                .hasMessageContaining("STT_URL");
    }

    /** Level 1 of the samples: the recorded answer of the engine for each recording, parsed by the client. */
    @TestFactory
    Stream<DynamicTest> recordedAnswersOfTheSamples() {
        return Samples.recordings(Samples.ROOT).stream().map(sample -> DynamicTest.dynamicTest(
                sample.getFileName().toString(), () -> {
                    server.reset();
                    server.expect(requestTo("http://whisper:8080/inference")).andRespond(
                            withSuccess(Samples.read(Samples.sibling(sample, ".json")), MediaType.APPLICATION_JSON));
                    AudioUpload audio = AudioUpload.of(Samples.bytes(sample));
                    String transcript = client.transcribe(audio.bytes(), audio.contentType(), "");
                    Samples.Expected expected = Samples.expected(sample);
                    assertThat(expected.recall(transcript)).as(transcript).isGreaterThanOrEqualTo(expected.minRecall());
                }));
    }
}
