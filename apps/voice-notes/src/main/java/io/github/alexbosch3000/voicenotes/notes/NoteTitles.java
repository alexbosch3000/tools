// Derives a short title from the text of a note, locally and for free: its first sentence, cut at a word.
package io.github.alexbosch3000.voicenotes.notes;

import java.util.Locale;
import org.jspecify.annotations.Nullable;

public final class NoteTitles {

    static final int MAX_LENGTH = 60;

    private NoteTitles() {
    }

    /** First sentence of the text, at most {@value #MAX_LENGTH} characters, ending at a whole word. */
    public static @Nullable String fromText(@Nullable String text) {
        if (text == null || text.isBlank()) {
            return null;
        }
        String sentence = text.strip().split("(?<=[.!?…])\\s+|\\R", 2)[0].strip()
                .replaceAll("[.!?…:;,]+$", "").strip();
        if (sentence.length() <= MAX_LENGTH) {
            return capitalize(sentence);
        }
        int cut = sentence.lastIndexOf(' ', MAX_LENGTH);
        return capitalize((cut > 0 ? sentence.substring(0, cut) : sentence.substring(0, MAX_LENGTH)).strip()) + "…";
    }

    private static String capitalize(String text) {
        return text.isEmpty() ? text : text.substring(0, 1).toUpperCase(Locale.FRENCH) + text.substring(1);
    }
}
