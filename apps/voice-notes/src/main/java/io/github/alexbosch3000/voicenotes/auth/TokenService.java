// Issues, checks and revokes API access tokens. Tokens expire after 30 days without use.
package io.github.alexbosch3000.voicenotes.auth;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class TokenService {

    static final Duration VALIDITY = Duration.ofDays(30);
    /** Extending the expiry at most once a day keeps reads from turning into writes. */
    private static final Duration EXTENSION_STEP = Duration.ofDays(1);

    private final TokenRepository tokens;
    private final Clock clock;

    TokenService(TokenRepository tokens, Clock clock) {
        this.tokens = tokens;
        this.clock = clock;
    }

    @Transactional
    String issue() {
        String token = Secrets.newToken("vn_");
        Instant now = now();
        tokens.insert(Secrets.sha256(token), now, now.plus(VALIDITY));
        return token;
    }

    /** Whether the token is valid; its expiry slides forward with use. */
    @Transactional
    boolean authenticate(String token) {
        Instant now = now();
        return tokens.findValid(Secrets.sha256(token), now).map(valid -> {
            Instant renewed = now.plus(VALIDITY);
            if (valid.expiresAt().plus(EXTENSION_STEP).isBefore(renewed)) {
                tokens.extend(valid.id(), renewed);
            }
            return true;
        }).orElse(false);
    }

    @Transactional
    void revoke(String token) {
        tokens.delete(Secrets.sha256(token));
    }

    /** Signs every device out, after a password change or a restore. */
    @Transactional
    void revokeAll() {
        tokens.deleteAll();
    }

    @Scheduled(cron = "0 45 3 * * *", zone = "${app.time-zone}")
    @Transactional
    void purgeExpired() {
        tokens.deleteExpired(now());
    }

    private Instant now() {
        return clock.instant().truncatedTo(ChronoUnit.SECONDS);
    }
}
