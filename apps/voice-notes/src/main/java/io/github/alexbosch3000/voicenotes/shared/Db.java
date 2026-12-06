// Conversions between Java values and their SQLite storage (ISO-8601 text, integer booleans, nullable numbers).
package io.github.alexbosch3000.voicenotes.shared;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import org.jspecify.annotations.Nullable;
import org.springframework.jdbc.support.KeyHolder;

/**
 * SQLite has no date type: instants are stored as ISO-8601 UTC text truncated to the second
 * ({@code 2026-11-03T09:00:00Z}), which always has the same length and therefore sorts chronologically.
 */
public final class Db {

    private Db() {
    }

    /** Generated key of the row just inserted. */
    public static long key(KeyHolder keys) {
        Number key = keys.getKey();
        if (key == null) {
            throw new IllegalStateException("The insert returned no generated key");
        }
        return key.longValue();
    }

    public static @Nullable String text(@Nullable Instant value) {
        return value == null ? null : value.truncatedTo(ChronoUnit.SECONDS).toString();
    }

    public static @Nullable String text(@Nullable Enum<?> value) {
        return value == null ? null : value.name();
    }

    public static @Nullable Instant instant(ResultSet rs, String column) throws SQLException {
        String value = rs.getString(column);
        return value == null ? null : Instant.parse(value);
    }

    public static @Nullable Long nullableLong(ResultSet rs, String column) throws SQLException {
        long value = rs.getLong(column);
        return rs.wasNull() ? null : value;
    }

    public static <E extends Enum<E>> @Nullable E enumValue(ResultSet rs, String column, Class<E> type)
            throws SQLException {
        String value = rs.getString(column);
        return value == null ? null : Enum.valueOf(type, value);
    }
}
