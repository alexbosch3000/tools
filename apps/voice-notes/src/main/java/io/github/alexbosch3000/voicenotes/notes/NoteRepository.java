// SQL access to notes and to their recordings.
package io.github.alexbosch3000.voicenotes.notes;

import io.github.alexbosch3000.voicenotes.shared.Db;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import org.jspecify.annotations.Nullable;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class NoteRepository {

    private static final String SELECT = """
            SELECT n.*, EXISTS (SELECT 1 FROM note_audio a WHERE a.note_id = n.id) AS has_audio,
                   s.note_id IS NOT NULL AS suggested, s.theme_id AS suggested_theme_id,
                   CASE WHEN s.theme_id IS NULL THEN NULL ELSE s.source END AS suggestion_source,
                   s.new_theme AS suggested_new_theme, s.title AS suggested_title, s.text AS suggested_text,
                   s.intent AS suggested_intent
            FROM note n LEFT JOIN note_suggestion s ON s.note_id = n.id""";

    private final JdbcClient jdbc;

    NoteRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    record Audio(String contentType, byte[] bytes) {
    }

    void insert(Note note, Instant now) {
        jdbc.sql("""
                INSERT INTO note (id, source, captured_at, received_at, updated_at, stage, status, no_ai, raw_text,
                                  text, title, theme_id)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""")
                .params(note.id(), Db.text(note.source()), Db.text(note.capturedAt()), Db.text(now), Db.text(now),
                        Db.text(note.stage()), Db.text(note.status()), note.noAi(), note.rawText(), note.text(),
                        note.title(), note.themeId())
                .update();
    }

    void insertAudio(String noteId, AudioUpload audio, Instant now) {
        jdbc.sql("INSERT INTO note_audio (note_id, content_type, size, bytes, created_at) VALUES (?, ?, ?, ?, ?)")
                .params(noteId, audio.contentType(), audio.bytes().length, audio.bytes(), Db.text(now)).update();
    }

    Optional<Note> findById(String id) {
        return jdbc.sql(SELECT + " WHERE n.id = ?").param(id).query(NoteRepository::map).optional();
    }

    /** Notes of a status, optionally of one theme and containing a text, most recent first. */
    List<Note> find(@Nullable NoteStatus status, @Nullable Long themeId, @Nullable String query, int limit) {
        List<String> where = new ArrayList<>();
        List<Object> params = new ArrayList<>();
        if (status != null) {
            where.add("n.status = ?");
            params.add(status.name());
        }
        if (themeId != null) {
            where.add("n.theme_id = ?");
            params.add(themeId);
        }
        if (query != null && !query.isBlank()) {
            where.add("instr(lower(coalesce(n.title, '') || ' ' || coalesce(n.text, '') || ' ' "
                    + "|| coalesce(n.raw_text, '')), lower(?)) > 0");
            params.add(query.strip());
        }
        params.add(limit);
        return jdbc.sql(SELECT + (where.isEmpty() ? "" : " WHERE " + String.join(" AND ", where))
                        + " ORDER BY n.captured_at DESC LIMIT ?")
                .params(params).query(NoteRepository::map).list();
    }

    void update(String id, @Nullable String title, @Nullable String text, @Nullable Long themeId, NoteStatus status,
            boolean noAi, Instant now) {
        jdbc.sql("""
                UPDATE note SET title = ?, text = ?, theme_id = ?, status = ?, no_ai = ?, updated_at = ?
                WHERE id = ?""")
                .params(title, text, themeId, status.name(), noAi, Db.text(now), id).update();
    }

    void delete(String id) {
        jdbc.sql("DELETE FROM note WHERE id = ?").param(id).update();
    }

    Optional<Audio> findAudio(String noteId) {
        return jdbc.sql("SELECT content_type, bytes FROM note_audio WHERE note_id = ?").param(noteId)
                .query((rs, n) -> new Audio(rs.getString("content_type"), rs.getBytes("bytes"))).optional();
    }

    /** Deletes the recordings of notes transcribed before {@code limit}; recordings still needed are kept. */
    int deleteAudioOfTranscribedBefore(Instant limit) {
        return jdbc.sql("""
                DELETE FROM note_audio WHERE created_at < ?
                AND note_id IN (SELECT id FROM note WHERE stage = 'TRANSCRIBED')""")
                .param(Db.text(limit)).update();
    }

    /**
     * Notes with a step due, oldest first: recordings waiting for their transcript whose next attempt is
     * due, and notes in the inbox without a theme that were not given a suggestion yet.
     */
    List<String> findDue(Instant now) {
        return jdbc.sql("""
                SELECT id FROM note n
                WHERE (stage = 'RECEIVED' AND (next_attempt_at IS NULL OR next_attempt_at <= ?))
                   OR (stage = 'TRANSCRIBED' AND status = 'INBOX' AND theme_id IS NULL
                       AND NOT EXISTS (SELECT 1 FROM note_suggestion s WHERE s.note_id = n.id))
                ORDER BY captured_at""")
                .param(Db.text(now)).query(String.class).list();
    }

    void recordTranscript(String id, String text, @Nullable String title, Instant now) {
        jdbc.sql("""
                UPDATE note SET stage = 'TRANSCRIBED', raw_text = ?, text = ?, title = coalesce(title, ?),
                                attempts = attempts + 1, next_attempt_at = NULL, updated_at = ?
                WHERE id = ? AND stage = 'RECEIVED'""")
                .params(text, text, title, Db.text(now), id).update();
    }

    /** Counts a failed attempt: retried at {@code next}, or given up when {@code next} is null. */
    void recordFailure(String id, @Nullable Instant next, Instant now) {
        jdbc.sql("""
                UPDATE note SET stage = ?, attempts = attempts + 1, next_attempt_at = ?, updated_at = ?
                WHERE id = ? AND stage = 'RECEIVED'""")
                .params(next == null ? Stage.FAILED.name() : Stage.RECEIVED.name(), Db.text(next), Db.text(now), id)
                .update();
    }

    void resetForRetry(String id, Instant now) {
        jdbc.sql("""
                UPDATE note SET stage = 'RECEIVED', attempts = 0, next_attempt_at = NULL, updated_at = ?
                WHERE id = ?""")
                .params(Db.text(now), id).update();
    }

    void saveSuggestion(String noteId, @Nullable Long themeId, @Nullable SuggestionSource source, Instant now) {
        jdbc.sql("""
                INSERT INTO note_suggestion (note_id, theme_id, source, created_at) VALUES (?, ?, ?, ?)
                ON CONFLICT (note_id) DO UPDATE SET theme_id = excluded.theme_id, source = excluded.source,
                                                    created_at = excluded.created_at""")
                .params(noteId, themeId, source == null ? null : source.name(), Db.text(now)).update();
    }

    /** Stores the AI's theme, or its proposal of a new theme when none fits; the local suggestion is replaced. */
    void saveAiTheme(String noteId, @Nullable Long themeId, @Nullable String newTheme, Instant now) {
        jdbc.sql("""
                INSERT INTO note_suggestion (note_id, theme_id, source, new_theme, created_at) VALUES (?, ?, ?, ?, ?)
                ON CONFLICT (note_id) DO UPDATE SET theme_id = excluded.theme_id, source = excluded.source,
                                                    new_theme = excluded.new_theme, created_at = excluded.created_at""")
                .params(noteId, themeId, themeId == null ? null : SuggestionSource.AI.name(), newTheme, Db.text(now))
                .update();
    }

    void saveAiClarification(String noteId, @Nullable String title, @Nullable String text, @Nullable String intent,
            Instant now) {
        jdbc.sql("""
                INSERT INTO note_suggestion (note_id, title, text, intent, created_at) VALUES (?, ?, ?, ?, ?)
                ON CONFLICT (note_id) DO UPDATE SET title = excluded.title, text = excluded.text,
                                                    intent = excluded.intent, created_at = excluded.created_at""")
                .params(noteId, title, text, intent, Db.text(now)).update();
    }

    void deleteAudio(String noteId) {
        jdbc.sql("DELETE FROM note_audio WHERE note_id = ?").param(noteId).update();
    }

    int countInInbox() {
        return jdbc.sql("SELECT COUNT(*) FROM note WHERE status = 'INBOX'").query(Integer.class).single();
    }

    private static Note map(ResultSet rs, int row) throws SQLException {
        return new Note(rs.getString("id"), Objects.requireNonNull(Db.enumValue(rs, "source", NoteSource.class)),
                Objects.requireNonNull(Db.instant(rs, "captured_at")),
                Objects.requireNonNull(Db.enumValue(rs, "stage", Stage.class)),
                Objects.requireNonNull(Db.enumValue(rs, "status", NoteStatus.class)), rs.getBoolean("no_ai"),
                rs.getString("raw_text"), rs.getString("text"), rs.getString("title"),
                Db.nullableLong(rs, "theme_id"), rs.getBoolean("has_audio"), rs.getInt("attempts"),
                Db.instant(rs, "next_attempt_at"),
                rs.getBoolean("suggested") ? new Suggestion(Db.nullableLong(rs, "suggested_theme_id"),
                        Db.enumValue(rs, "suggestion_source", SuggestionSource.class),
                        rs.getString("suggested_new_theme"), rs.getString("suggested_title"),
                        rs.getString("suggested_text"), rs.getString("suggested_intent")) : null);
    }
}
