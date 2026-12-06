// Counts the AI calls of the current day, in the owner's time zone, against AI_MAX_CALLS_PER_DAY.
package io.github.alexbosch3000.voicenotes.assistant;

import io.github.alexbosch3000.voicenotes.shared.AppProperties;
import java.time.Clock;
import java.time.LocalDate;
import org.springframework.stereotype.Component;

@Component
class DailyQuota {

    private final AiCallRepository calls;
    private final AppProperties app;
    private final Clock clock;

    DailyQuota(AiCallRepository calls, AppProperties app, Clock clock) {
        this.calls = calls;
        this.app = app;
        this.clock = clock;
    }

    /** Calls made since midnight, whatever their outcome: each one may have been billed. */
    int usedToday() {
        return calls.countSince(LocalDate.now(clock.withZone(app.timeZone())).atStartOfDay(app.timeZone())
                .toInstant());
    }
}
