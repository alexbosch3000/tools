// SQL access to the audit log of AI calls.
package io.github.alexbosch3000.voicenotes.assistant;

import io.github.alexbosch3000.voicenotes.shared.Db;
import java.time.Instant;
import java.util.Set;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class AiCallRepository {

    enum Trigger { AUTO, MANUAL }

    /** One call to the AI, without any content. */
    record AiCall(String noteId, Instant at, Trigger trigger, Set<AiFeature> features, String model,
            long inputTokens, long outputTokens, long durationMs, Outcome outcome, @Nullable String requestId) {
    }

    private final JdbcClient jdbc;

    AiCallRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    void insert(AiCall call) {
        jdbc.sql("""
                INSERT INTO ai_call (note_id, created_at, trigger, features, model, input_tokens, output_tokens,
                                     duration_ms, outcome, request_id)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""")
                .params(call.noteId(), Db.text(call.at()), call.trigger().name(),
                        call.features().stream().sorted().map(Enum::name).collect(Collectors.joining(",")),
                        call.model(), call.inputTokens(), call.outputTokens(), call.durationMs(),
                        call.outcome().name(), call.requestId())
                .update();
    }

    int countSince(Instant since) {
        return jdbc.sql("SELECT COUNT(*) FROM ai_call WHERE created_at >= ?").param(Db.text(since))
                .query(Integer.class).single();
    }
}
