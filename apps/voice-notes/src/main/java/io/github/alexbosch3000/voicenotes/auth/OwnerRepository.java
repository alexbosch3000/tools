// SQL access to the single owner of the instance and to its password hash.
package io.github.alexbosch3000.voicenotes.auth;

import io.github.alexbosch3000.voicenotes.shared.Db;
import java.time.Instant;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class OwnerRepository {

    private final JdbcClient jdbc;

    OwnerRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    record Owner(String username, String passwordHash) {
    }

    boolean exists() {
        return jdbc.sql("SELECT COUNT(*) FROM owner").query(Integer.class).single() > 0;
    }

    Optional<Owner> find() {
        return jdbc.sql("SELECT username, password_hash FROM owner WHERE id = 1")
                .query((rs, n) -> new Owner(rs.getString("username"), rs.getString("password_hash"))).optional();
    }

    void insert(String username, String passwordHash, Instant now) {
        jdbc.sql("INSERT INTO owner (id, username, password_hash, created_at) VALUES (1, ?, ?, ?)")
                .params(username, passwordHash, Db.text(now)).update();
    }

    void updatePassword(String passwordHash) {
        jdbc.sql("UPDATE owner SET password_hash = ? WHERE id = 1").param(passwordHash).update();
    }
}
