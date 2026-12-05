// SQL access to themes; keywords are stored comma-separated.
package io.github.alexbosch3000.voicenotes.themes;

import io.github.alexbosch3000.voicenotes.shared.Db;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

@Repository
class ThemeRepository {

    private static final String SELECT = """
            SELECT t.*, (SELECT COUNT(*) FROM note n WHERE n.theme_id = t.id AND n.status = 'FILED') AS note_count
            FROM theme t""";

    private final JdbcClient jdbc;

    ThemeRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    List<Theme> findAll() {
        return jdbc.sql(SELECT + " ORDER BY t.archived, t.position, t.name").query(ThemeRepository::map).list();
    }

    Optional<Theme> findById(long id) {
        return jdbc.sql(SELECT + " WHERE t.id = ?").param(id).query(ThemeRepository::map).optional();
    }

    long insert(ThemeService.ThemeData data, Instant now) {
        KeyHolder keys = new GeneratedKeyHolder();
        jdbc.sql("""
                INSERT INTO theme (name, description, keywords, color, position, archived, created_at)
                VALUES (?, ?, ?, ?, (SELECT COALESCE(MAX(position), 0) + 1 FROM theme), ?, ?)""")
                .params(data.name(), data.description(), String.join(",", data.keywords()), data.color(),
                        data.archived(), Db.text(now))
                .update(keys);
        return Db.key(keys);
    }

    void update(long id, ThemeService.ThemeData data) {
        jdbc.sql("UPDATE theme SET name = ?, description = ?, keywords = ?, color = ?, archived = ? WHERE id = ?")
                .params(data.name(), data.description(), String.join(",", data.keywords()), data.color(),
                        data.archived(), id)
                .update();
    }

    void move(long id, int position) {
        jdbc.sql("UPDATE theme SET position = ? WHERE id = ?").params(position, id).update();
    }

    void delete(long id) {
        jdbc.sql("DELETE FROM theme WHERE id = ?").param(id).update();
    }

    private static Theme map(ResultSet rs, int row) throws SQLException {
        String keywords = rs.getString("keywords");
        return new Theme(rs.getLong("id"), rs.getString("name"), rs.getString("description"),
                keywords.isBlank() ? List.of() : Arrays.stream(keywords.split(",")).toList(),
                rs.getString("color"), rs.getInt("position"), rs.getBoolean("archived"), rs.getInt("note_count"));
    }
}
