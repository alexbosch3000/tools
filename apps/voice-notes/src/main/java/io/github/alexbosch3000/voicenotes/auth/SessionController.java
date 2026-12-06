// Session endpoints: bootstrap state for the UI, first-run setup, login, logout and password change.
package io.github.alexbosch3000.voicenotes.auth;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Duration;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
class SessionController {

    private static final Logger LOG = LoggerFactory.getLogger(SessionController.class);
    private static final String USERNAME = "[a-zA-Z0-9._-]{3,32}";

    private final AuthService auth;
    private final AuthenticationManager authenticationManager;
    private final TokenService tokens;
    private final LoginThrottle throttle;
    private final AuthMetrics metrics;

    SessionController(AuthService auth, AuthenticationManager authenticationManager, TokenService tokens,
            LoginThrottle throttle, AuthMetrics metrics) {
        this.auth = auth;
        this.authenticationManager = authenticationManager;
        this.tokens = tokens;
        this.throttle = throttle;
        this.metrics = metrics;
    }

    /** @param username the owner, when the token sent is valid; null otherwise */
    record SessionState(boolean setupRequired, @Nullable String username) {
    }

    /** @param token to send as "Authorization: Bearer token"; valid 30 days after its last use */
    record Session(String token, String username) {
    }

    record SetupRequest(@NotBlank @Pattern(regexp = USERNAME) String username,
            @NotBlank @Size(min = 8, max = 128) String password) {
    }

    record LoginRequest(@NotBlank @Size(max = 32) String username, @NotBlank @Size(max = 128) String password) {
    }

    record PasswordChange(@NotBlank @Size(max = 128) String currentPassword,
            @NotBlank @Size(min = 8, max = 128) String newPassword) {
    }

    /** First call of the UI: whether setup is needed, and whether the token sent is valid. */
    @GetMapping("/api/session")
    SessionState session() {
        Authentication current = SecurityContextHolder.getContext().getAuthentication();
        boolean signedIn = current != null && current.isAuthenticated() && "owner".equals(current.getPrincipal());
        return new SessionState(auth.setupRequired(), signedIn ? auth.username() : null);
    }

    @PostMapping("/api/setup")
    @ResponseStatus(HttpStatus.CREATED)
    Session setup(@Valid @RequestBody SetupRequest request) {
        String token = auth.setup(request.username(), request.password());
        LOG.info("Instance set up");
        return new Session(token, auth.username());
    }

    @PostMapping("/api/auth/login")
    Session login(@Valid @RequestBody LoginRequest request) {
        Duration wait = throttle.retryAfter(request.username());
        if (!wait.isZero() && !wait.isNegative()) {
            metrics.login(AuthMetrics.Outcome.THROTTLED);
            LOG.warn("Login refused: too many failed attempts");
            throw new TooManyAttemptsException(wait);
        }
        try {
            authenticationManager.authenticate(
                    UsernamePasswordAuthenticationToken.unauthenticated(request.username(), request.password()));
        } catch (AuthenticationException e) {
            throttle.failed(request.username());
            metrics.login(AuthMetrics.Outcome.FAILURE);
            LOG.warn("Login failed");
            throw e;
        }
        throttle.succeeded(request.username());
        metrics.login(AuthMetrics.Outcome.SUCCESS);
        LOG.info("Login succeeded");
        return new Session(tokens.issue(), auth.username());
    }

    /** Revokes the token sent; the other devices stay signed in. */
    @PostMapping("/api/auth/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void logout(HttpServletRequest request) {
        String authorization = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (authorization != null) {
            tokens.revoke(authorization.replaceFirst("(?i)^Bearer\\s+", "").trim());
        }
    }

    /** Changes the password and signs every other device out. */
    @PostMapping("/api/auth/password")
    Session changePassword(@Valid @RequestBody PasswordChange request) {
        String token = auth.changePassword(request.currentPassword(), request.newPassword());
        LOG.info("Password changed: every other device is signed out");
        return new Session(token, auth.username());
    }

    /** Raised when a username failed too many times recently. */
    static final class TooManyAttemptsException extends RuntimeException {

        private final Duration wait;

        TooManyAttemptsException(Duration wait) {
            super("Too many login attempts");
            this.wait = wait;
        }
    }

    @ExceptionHandler(TooManyAttemptsException.class)
    ResponseEntity<ProblemDetail> tooManyAttempts(TooManyAttemptsException e) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.TOO_MANY_REQUESTS,
                "Trop de tentatives. Réessayez dans " + Math.max(1, e.wait.toMinutes()) + " minutes.");
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .header(HttpHeaders.RETRY_AFTER, String.valueOf(e.wait.toSeconds())).body(problem);
    }

    @ExceptionHandler(AuthenticationException.class)
    @ResponseStatus(HttpStatus.UNAUTHORIZED)
    ProblemDetail badCredentials(AuthenticationException e) {
        String detail = e instanceof BadCredentialsException
                ? "Identifiant ou mot de passe incorrect." : "Connexion impossible.";
        return ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED, detail);
    }
}
