// Effective configuration of the engines, shown in the settings screen for transparency.
package io.github.alexbosch3000.voicenotes.processing;

import io.github.alexbosch3000.voicenotes.assistant.AiMode;
import io.github.alexbosch3000.voicenotes.assistant.AiProperties;
import io.github.alexbosch3000.voicenotes.assistant.AssistantService;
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
    private final AssistantService assistant;

    StatusController(SpeechToText stt, SttProperties sttProperties, AppProperties properties,
            AssistantService assistant) {
        this.stt = stt;
        this.sttProperties = sttProperties;
        this.properties = properties;
        this.assistant = assistant;
    }

    /**
     * @param configured whether STT_URL is set
     * @param available  whether the engine answers right now
     * @param model      model the engine runs, as configured
     */
    record Transcription(boolean configured, boolean available, String model) {
    }

    /**
     * @param enabled        whether notes may be sent to the AI at all
     * @param redact         whether personal data is replaced by markers before sending
     * @param maxCallsPerDay daily quota of calls
     * @param callsToday     calls made today
     */
    record Ai(boolean enabled, String model, String effort, AiMode clarify, AiMode classify, boolean redact,
            int maxCallsPerDay, int callsToday) {
    }

    /**
     * @param maxAudioSeconds      longest recording allowed
     * @param audioRetentionDays   days a recording is kept once transcribed
     */
    record Status(Transcription transcription, Ai ai, int maxAudioSeconds, int audioRetentionDays) {
    }

    @GetMapping("/api/status")
    Status status() {
        AiProperties ai = assistant.settings();
        return new Status(new Transcription(sttProperties.url() != null && !sttProperties.url().toString().isBlank(),
                stt.available(), sttProperties.model()),
                new Ai(assistant.enabled(), ai.model(), ai.effort(), ai.clarify(), ai.classify(), ai.redact(),
                        ai.maxCallsPerDay(), assistant.callsToday()),
                properties.maxAudioSeconds(), properties.audioRetentionDays());
    }
}
