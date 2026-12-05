// Effective configuration of the engines, shown in the settings screen for transparency.
package io.github.alexbosch3000.voicenotes.processing;

import io.github.alexbosch3000.voicenotes.shared.AppProperties;
import io.github.alexbosch3000.voicenotes.transcription.SpeechToText;
import io.github.alexbosch3000.voicenotes.transcription.SttProperties;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class StatusController {

    private final SpeechToText stt;
    private final SttProperties sttProperties;
    private final AppProperties properties;

    StatusController(SpeechToText stt, SttProperties sttProperties, AppProperties properties) {
        this.stt = stt;
        this.sttProperties = sttProperties;
        this.properties = properties;
    }

    /**
     * @param configured whether STT_URL is set
     * @param available  whether the engine answers right now
     * @param model      model the engine runs, as configured
     */
    record Transcription(boolean configured, boolean available, String model) {
    }

    /**
     * @param maxAudioSeconds      longest recording allowed
     * @param audioRetentionDays   days a recording is kept once transcribed
     */
    record Status(Transcription transcription, int maxAudioSeconds, int audioRetentionDays) {
    }

    @GetMapping("/api/status")
    Status status() {
        return new Status(new Transcription(sttProperties.url() != null && !sttProperties.url().toString().isBlank(),
                stt.available(), sttProperties.model()), properties.maxAudioSeconds(), properties.audioRetentionDays());
    }
}
