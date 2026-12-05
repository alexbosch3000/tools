// What the AI may be asked for a note; both are asked in one call when both apply.
package io.github.alexbosch3000.voicenotes.assistant;

public enum AiFeature {
    /** A clarified text, a title and the intent of the note. */
    CLARIFY,
    /** A theme among the existing ones, or the name of a new one. */
    CLASSIFY
}
