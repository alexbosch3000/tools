// Level 2 of the samples: transcribes every recording with the real engine and reports the recall per file.
package io.github.alexbosch3000.voicenotes.transcription;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alexbosch3000.voicenotes.Samples;
import io.github.alexbosch3000.voicenotes.notes.AudioUpload;
import java.net.URI;
import java.nio.file.Files;
import java.time.Clock;
import java.time.Duration;
import java.util.Locale;
import java.util.stream.Stream;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.TestFactory;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

/**
 * Needs a whisper.cpp server, {@code make whisper}, at STT_URL (http://localhost:8178 by default):
 * {@code make test-stt}. Skipped in CI. It also reads the private recordings (git-ignored) when they are
 * present on this machine.
 */
@EnabledIfEnvironmentVariable(named = "VOICENOTES_STT_TESTS", matches = "1")
class SttAcceptanceTest {

    @TestFactory
    Stream<DynamicTest> recordings() {
        String url = System.getenv().getOrDefault("STT_URL", "http://localhost:8178");
        WhisperCppClient client = new WhisperCppClient(
                new SttProperties(URI.create(url), Duration.ofMinutes(5), "local"), Clock.systemUTC());
        return Stream.of(Samples.ROOT, Samples.ROOT.resolve("private"))
                .flatMap(folder -> Samples.recordings(folder).stream())
                .filter(sample -> Files.exists(Samples.sibling(sample, ".expected.txt")))
                .map(sample -> DynamicTest.dynamicTest(sample.getFileName().toString(), () -> {
                    AudioUpload audio = AudioUpload.of(Samples.bytes(sample));
                    String transcript = client.transcribe(audio.bytes(), audio.contentType(), "");
                    Samples.Expected expected = Samples.expected(sample);
                    double recall = expected.recall(transcript);
                    System.out.printf(Locale.ROOT, "%-40s recall %.2f  %s%n", sample.getFileName(), recall, transcript);
                    assertThat(recall).as(transcript).isGreaterThanOrEqualTo(expected.minRecall());
                }));
    }
}
