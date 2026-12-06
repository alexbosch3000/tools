// REST endpoints of the themes.
package io.github.alexbosch3000.voicenotes.themes;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
class ThemeController {

    private final ThemeService themes;

    ThemeController(ThemeService themes) {
        this.themes = themes;
    }

    /** @param keywords words or phrases (40 characters at most each) pointing to this theme */
    record ThemeRequest(
            @NotBlank @Size(max = 60) String name,
            @NotNull @Size(max = 500) String description,
            @NotNull @Size(max = 50) List<@NotNull @Size(max = 40) String> keywords,
            @NotBlank @Pattern(regexp = "#[0-9a-fA-F]{6}") String color,
            boolean archived) {

        ThemeService.ThemeData data() {
            return new ThemeService.ThemeData(name, description, keywords, color, archived);
        }
    }

    record ThemeOrder(@NotNull @Size(max = 200) List<@NotNull Long> ids) {
    }

    @GetMapping("/api/themes")
    List<Theme> list() {
        return themes.list();
    }

    @PostMapping("/api/themes")
    @ResponseStatus(HttpStatus.CREATED)
    Theme create(@Valid @RequestBody ThemeRequest request) {
        return themes.create(request.data());
    }

    @PutMapping("/api/themes/{id}")
    Theme update(@PathVariable long id, @Valid @RequestBody ThemeRequest request) {
        return themes.update(id, request.data());
    }

    @PutMapping("/api/themes/order")
    List<Theme> reorder(@Valid @RequestBody ThemeOrder order) {
        return themes.reorder(order.ids());
    }

    @DeleteMapping("/api/themes/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable long id) {
        themes.delete(id);
    }
}
