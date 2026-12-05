// What the processing suggests for a note, for the owner to accept or correct.
package io.github.alexbosch3000.voicenotes.notes;

import org.jspecify.annotations.Nullable;

/**
 * @param themeId  suggested theme; null when nothing was found, or the theme was deleted since
 * @param source   where the theme suggestion comes from; null without a theme
 * @param newTheme name of a theme to create, proposed by the AI when no existing theme fits
 * @param title    title proposed by the AI
 * @param text     clarified text proposed by the AI; the transcript itself is never changed
 * @param intent   what the note is about, in one sentence, according to the AI
 */
public record Suggestion(@Nullable Long themeId, @Nullable SuggestionSource source, @Nullable String newTheme,
        @Nullable String title, @Nullable String text, @Nullable String intent) {
}
