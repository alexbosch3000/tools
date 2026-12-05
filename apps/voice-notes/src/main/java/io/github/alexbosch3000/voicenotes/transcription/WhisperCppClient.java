// Client of the whisper.cpp HTTP server: one transcription at a time, availability probed and cached.
package io.github.alexbosch3000.voicenotes.transcription;

import io.github.alexbosch3000.voicenotes.shared.UnavailableException;
import java.net.URI;
import java.net.http.HttpClient;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.Semaphore;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * The server runs in its own container on an internal network: it has no authentication and must
 * never be published. Requests go one at a time, as in family-hub's Tesseract: on a NAS, two
 * transcriptions side by side would only compete for the same few cores. The language, the voice
 * activity detection and the thread count are set on the server command line.
 */
@Component
class WhisperCppClient implements SpeechToText {

    private static final Logger LOG = LoggerFactory.getLogger(WhisperCppClient.class);
    private static final Duration PROBE_VALIDITY = Duration.ofSeconds(30);
    private static final int MAX_PROMPT = 200;

    private final @Nullable RestClient client;
    private final Clock clock;
    private final Semaphore oneAtATime = new Semaphore(1);
    private volatile @Nullable Probe probe;

    private record Probe(boolean available, Instant at) {
    }

    /** Body of the server's answer with response_format=json; an error is reported in {@code error}. */
    record Answer(@Nullable String text, @Nullable String error) {
    }

    @Autowired
    WhisperCppClient(SttProperties properties, Clock clock) {
        this(properties, RestClient.builder().requestFactory(requestFactory(properties.timeout())), clock);
    }

    /** @param builder carries the HTTP transport, replaced by a mock server in tests */
    WhisperCppClient(SttProperties properties, RestClient.Builder builder, Clock clock) {
        this.clock = clock;
        URI url = properties.url();
        if (url == null || url.toString().isBlank()) {
            this.client = null;
            LOG.atWarn().log("STT_URL is not set: recordings will wait for a transcription engine");
        } else {
            this.client = builder.baseUrl(url.toString()).build();
        }
    }

    private static JdkClientHttpRequestFactory requestFactory(Duration timeout) {
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build());
        factory.setReadTimeout(timeout);
        return factory;
    }

    @Override
    public boolean available() {
        Probe known = probe;
        if (known == null || known.at().plus(PROBE_VALIDITY).isBefore(clock.instant())) {
            known = new Probe(check(), clock.instant());
            probe = known;
        }
        return known.available();
    }

    /** The server answers {@code /health} with 200 once its model is loaded. */
    private boolean check() {
        if (client == null) {
            return false;
        }
        try {
            client.get().uri("/health").retrieve().toBodilessEntity();
            return true;
        } catch (RestClientException e) {
            return false;
        }
    }

    @Override
    public String transcribe(byte[] audio, String contentType, String prompt) {
        if (client == null) {
            throw new UnavailableException("Aucun moteur de transcription n'est configuré (STT_URL).");
        }
        try {
            oneAtATime.acquire();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new UnavailableException("Transcription interrompue.");
        }
        try {
            Answer answer = client.post().uri("/inference").contentType(MediaType.MULTIPART_FORM_DATA)
                    .body(form(audio, contentType, prompt)).retrieve().body(Answer.class);
            if (answer == null || answer.error() != null || answer.text() == null) {
                throw new UnavailableException("Le moteur de transcription n'a pas pu lire l'enregistrement.");
            }
            probe = new Probe(true, clock.instant());
            return answer.text().strip();
        } catch (RestClientException e) {
            probe = new Probe(false, clock.instant());
            LOG.atWarn().addKeyValue("error.type", e.getClass().getSimpleName()).log("Transcription engine failed");
            throw new UnavailableException("Le moteur de transcription ne répond pas.");
        } finally {
            oneAtATime.release();
        }
    }

    /**
     * temperature=0 makes the decoding deterministic, and the prompt (theme names) biases the
     * vocabulary towards the words the owner uses.
     */
    private static MultiValueMap<String, Object> form(byte[] audio, String contentType, String prompt) {
        MultiValueMap<String, Object> form = new LinkedMultiValueMap<>();
        String extension = contentType.substring(contentType.indexOf('/') + 1).replace("mp4", "m4a");
        form.add("file", new ByteArrayResource(audio) {
            @Override
            public String getFilename() {
                return "note." + extension;
            }
        });
        form.add("response_format", "json");
        form.add("temperature", "0");
        if (!prompt.isBlank()) {
            form.add("prompt", prompt.length() > MAX_PROMPT ? prompt.substring(0, MAX_PROMPT) : prompt);
        }
        return form;
    }
}
