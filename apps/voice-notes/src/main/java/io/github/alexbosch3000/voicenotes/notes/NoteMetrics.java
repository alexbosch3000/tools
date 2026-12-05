// Business metrics of the notes: captures by source and the size of the inbox.
package io.github.alexbosch3000.voicenotes.notes;

import io.github.alexbosch3000.voicenotes.shared.Telemetry;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.Gauge;
import java.util.Locale;
import org.springframework.stereotype.Component;

@Component
class NoteMetrics {

    NoteMetrics(NoteRepository notes) {
        Gauge.builder(Telemetry.PREFIX + "inbox.size", notes, NoteRepository::countInInbox)
                .description("Notes waiting in the inbox").register(Telemetry.registry());
    }

    void captured(NoteSource source) {
        Counter.builder(Telemetry.PREFIX + "notes.captured").description("Notes captured")
                .tag("source", source.name().toLowerCase(Locale.ROOT)).register(Telemetry.registry()).increment();
    }
}
