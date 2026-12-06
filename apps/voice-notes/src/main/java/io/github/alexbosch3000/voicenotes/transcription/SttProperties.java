// Settings of the transcription engine, bound from the stt.* properties (STT_* environment variables).
package io.github.alexbosch3000.voicenotes.transcription;

import java.net.URI;
import java.time.Duration;
import org.jspecify.annotations.Nullable;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * @param url     base URL of the whisper.cpp server, for example http://whisper:8080; empty disables transcription
 * @param timeout longest time one transcription may take before it is abandoned and retried later
 * @param model   name of the model the server runs, shown in the settings screen
 */
@ConfigurationProperties("stt")
public record SttProperties(@Nullable URI url, Duration timeout, String model) {
}
