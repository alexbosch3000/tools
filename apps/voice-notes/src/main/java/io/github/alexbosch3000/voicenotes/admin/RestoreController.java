// Restore of a database backup: by the owner, or without signing in while the instance has no owner yet.
package io.github.alexbosch3000.voicenotes.admin;

import io.github.alexbosch3000.voicenotes.shared.ConflictException;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
class RestoreController {

    private final RestoreService restores;

    RestoreController(RestoreService restores) {
        this.restores = restores;
    }

    /** The body is the backup file itself, as downloaded from {@code /api/admin/backup}. */
    @PostMapping(path = "/api/admin/restore", consumes = MediaType.APPLICATION_OCTET_STREAM_VALUE)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @io.swagger.v3.oas.annotations.parameters.RequestBody(content = @Content(
            mediaType = MediaType.APPLICATION_OCTET_STREAM_VALUE, schema = @Schema(type = "string", format = "binary")))
    void restore(HttpServletRequest request) throws IOException {
        restores.restore(request.getInputStream());
    }

    /** Same as {@link #restore}, open to anyone as long as nobody has set the instance up: automates a new instance. */
    @PostMapping(path = "/api/setup/restore", consumes = MediaType.APPLICATION_OCTET_STREAM_VALUE)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @io.swagger.v3.oas.annotations.parameters.RequestBody(content = @Content(
            mediaType = MediaType.APPLICATION_OCTET_STREAM_VALUE, schema = @Schema(type = "string", format = "binary")))
    void setupRestore(HttpServletRequest request) throws IOException {
        if (!restores.freshInstance()) {
            throw new ConflictException("Le carnet est déjà configuré : connectez-vous pour restaurer.");
        }
        restores.restore(request.getInputStream());
    }
}
