// What the processing suggests for a note in the inbox, for the owner to accept or correct.
package io.github.alexbosch3000.voicenotes.notes;

import org.jspecify.annotations.Nullable;

/**
 * @param themeId suggested theme; null when nothing was found, or the theme was deleted since
 * @param source  where the theme suggestion comes from; null without a theme
 */
public record Suggestion(@Nullable Long themeId, @Nullable SuggestionSource source) {
}
