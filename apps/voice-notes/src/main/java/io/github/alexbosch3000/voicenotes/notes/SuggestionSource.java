// Where the theme suggested for a note comes from.
package io.github.alexbosch3000.voicenotes.notes;

public enum SuggestionSource {
    /** Notes the owner already filed with the same words. */
    HISTORY,
    /** The theme's name or keywords. */
    RULE,
    /** The AI, when the local steps found nothing. */
    AI
}
