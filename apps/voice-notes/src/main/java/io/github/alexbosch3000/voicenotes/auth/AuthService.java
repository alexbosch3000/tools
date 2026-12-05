// Public API of the access area: whether the instance is set up, first-run setup and password change.
package io.github.alexbosch3000.voicenotes.auth;

import io.github.alexbosch3000.voicenotes.shared.ConflictException;
import io.github.alexbosch3000.voicenotes.shared.InvalidRequestException;
import java.time.Clock;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final OwnerRepository owners;
    private final TokenService tokens;
    private final PasswordEncoder passwordEncoder;
    private final Clock clock;

    AuthService(OwnerRepository owners, TokenService tokens, PasswordEncoder passwordEncoder, Clock clock) {
        this.owners = owners;
        this.tokens = tokens;
        this.passwordEncoder = passwordEncoder;
        this.clock = clock;
    }

    /** Whether nobody owns the instance yet: setup, and restore without signing in, are then open. */
    public boolean setupRequired() {
        return !owners.exists();
    }

    public String username() {
        return owners.find().map(OwnerRepository.Owner::username).orElse("");
    }

    /** Signs every device out, for example after a restore brought back the tokens of the backup. */
    @Transactional
    public void signOutEverywhere() {
        tokens.revokeAll();
    }

    /** Creates the owner and returns a first access token; refused once the instance has an owner. */
    @Transactional
    String setup(String username, String password) {
        if (!setupRequired()) {
            throw new ConflictException("Le carnet est déjà configuré.");
        }
        owners.insert(username.trim(), passwordEncoder.encode(password), clock.instant());
        return tokens.issue();
    }

    /** Signs every device out and returns a token for the device that asked. */
    @Transactional
    String changePassword(String currentPassword, String newPassword) {
        OwnerRepository.Owner owner = owners.find()
                .orElseThrow(() -> new ConflictException("Le carnet n'est pas configuré."));
        if (!passwordEncoder.matches(currentPassword, owner.passwordHash())) {
            throw new InvalidRequestException("Mot de passe actuel incorrect.");
        }
        owners.updatePassword(passwordEncoder.encode(newPassword));
        tokens.revokeAll();
        return tokens.issue();
    }
}
