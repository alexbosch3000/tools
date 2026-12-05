// A theme (list) notes are filed into, with what guides the suggestions: description and keywords.
package io.github.alexbosch3000.voicenotes.themes;

import java.util.List;

/**
 * @param keywords   words or phrases that point to this theme when a note contains them
 * @param position   order of display, smallest first
 * @param archived   hidden from capture and suggestions, its notes are kept
 * @param noteCount  notes filed in this theme
 */
public record Theme(long id, String name, String description, List<String> keywords, String color, int position,
        boolean archived, int noteCount) {
}
