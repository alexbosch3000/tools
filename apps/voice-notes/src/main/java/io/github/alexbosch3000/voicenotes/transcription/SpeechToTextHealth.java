// Health of the transcription engine on /actuator/health, outside the readiness group on purpose.
package io.github.alexbosch3000.voicenotes.transcription;

import org.springframework.boot.health.contributor.Health;
import org.springframework.boot.health.contributor.HealthIndicator;
import org.springframework.stereotype.Component;

/**
 * Capture keeps working while the engine is down (notes wait for it), so the service stays ready:
 * this indicator only reports, it never takes the service out of rotation.
 */
@Component("stt")
class SpeechToTextHealth implements HealthIndicator {

    private final SpeechToText stt;

    SpeechToTextHealth(SpeechToText stt) {
        this.stt = stt;
    }

    @Override
    public Health health() {
        return stt.available() ? Health.up().build() : Health.down().withDetail("reason", "engine unreachable").build();
    }
}
