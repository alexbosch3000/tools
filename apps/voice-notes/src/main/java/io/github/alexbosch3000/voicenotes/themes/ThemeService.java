// Public API of the themes area: list, create, edit, reorder and delete the themes notes are filed into.
package io.github.alexbosch3000.voicenotes.themes;

import io.github.alexbosch3000.voicenotes.shared.NotFoundException;
import java.time.Clock;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import org.jspecify.annotations.Nullable;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ThemeService {

    private final ThemeRepository repository;
    private final JdbcClient jdbc;
    private final Clock clock;

    ThemeService(ThemeRepository repository, JdbcClient jdbc, Clock clock) {
        this.repository = repository;
        this.jdbc = jdbc;
        this.clock = clock;
    }

    /** Values of a theme to create or update; keywords are trimmed, lower-cased and deduplicated. */
    public record ThemeData(String name, String description, List<String> keywords, String color,
            boolean archived) {

        public ThemeData {
            name = name.strip();
            description = description.strip();
            keywords = List.copyOf(new LinkedHashSet<>(keywords.stream()
                    .map(k -> k.replaceAll("[,\\s]+", " ").strip().toLowerCase(Locale.FRENCH))
                    .filter(k -> !k.isEmpty()).toList()));
        }
    }

    public List<Theme> list() {
        return repository.findAll();
    }

    /** Themes that capture and suggestions may use. */
    public List<Theme> active() {
        return repository.findAll().stream().filter(t -> !t.archived()).toList();
    }

    public Theme get(long id) {
        return repository.findById(id).orElseThrow(() -> new NotFoundException("Thème introuvable."));
    }

    public @Nullable Theme find(@Nullable Long id) {
        return id == null ? null : repository.findById(id).orElse(null);
    }

    @Transactional
    public Theme create(ThemeData data) {
        return get(repository.insert(data, clock.instant()));
    }

    @Transactional
    public Theme update(long id, ThemeData data) {
        get(id);
        repository.update(id, data);
        return get(id);
    }

    /** Puts the themes in the given order; themes not listed keep their place after them. */
    @Transactional
    public List<Theme> reorder(List<Long> ids) {
        int position = 1;
        for (long id : ids) {
            get(id);
            repository.move(id, position++);
        }
        for (Theme theme : repository.findAll()) {
            if (!ids.contains(theme.id())) {
                repository.move(theme.id(), position++);
            }
        }
        return list();
    }

    /** The notes filed in the theme go back to the inbox, so that nothing is lost. */
    @Transactional
    public void delete(long id) {
        get(id);
        jdbc.sql("UPDATE note SET status = 'INBOX', theme_id = NULL WHERE theme_id = ? AND status = 'FILED'")
                .param(id).update();
        repository.delete(id);
    }
}
