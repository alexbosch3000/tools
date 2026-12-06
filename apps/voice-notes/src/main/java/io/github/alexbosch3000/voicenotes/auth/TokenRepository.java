// SQL access to API access tokens, stored by hash.
package io.github.alexbosch3000.voicenotes.auth;

import io.github.alexbosch3000.voicenotes.shared.Db;
import java.time.Instant;
import java.util.Objects;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class TokenRepository {

    private final JdbcClient jdbc;

    TokenRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    record ValidToken(long id, Instant expiresAt) {
    }

    void insert(String hash, Instant now, Instant expiresAt) {
        jdbc.sql("INSERT INTO auth_token (token_hash, created_at, expires_at) VALUES (?, ?, ?)")
                .params(hash, Db.text(now), Db.text(expiresAt)).update();
    }

    Optional<ValidToken> findValid(String hash, Instant now) {
        return jdbc.sql("SELECT id, expires_at FROM auth_token WHERE token_hash = ? AND expires_at > ?")
                .params(hash, Db.text(now))
                .query((rs, n) -> new ValidToken(rs.getLong("id"),
                        Objects.requireNonNull(Db.instant(rs, "expires_at"))))
                .optional();
    }

    void extend(long id, Instant expiresAt) {
        jdbc.sql("UPDATE auth_token SET expires_at = ? WHERE id = ?").params(Db.text(expiresAt), id).update();
    }

    void delete(String hash) {
        jdbc.sql("DELETE FROM auth_token WHERE token_hash = ?").param(hash).update();
    }

    void deleteAll() {
        jdbc.sql("DELETE FROM auth_token").update();
    }

    int deleteExpired(Instant now) {
        return jdbc.sql("DELETE FROM auth_token WHERE expires_at <= ?").param(Db.text(now)).update();
    }
}
