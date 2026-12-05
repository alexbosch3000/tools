// Answer the AI must give, as a JSON schema derived from this record (structured output).
package io.github.alexbosch3000.voicenotes.assistant;

import com.fasterxml.jackson.annotation.JsonPropertyDescription;

/**
 * Empty strings and 0 stand for "nothing", so that every field is always present. The answer is
 * untrusted: {@link AnalysisValidator} checks it before anything is stored.
 */
public record Analysis(
        @JsonPropertyDescription("Clarify task: title of the note, at most 60 characters; empty otherwise")
        String title,
        @JsonPropertyDescription("Clarify task: the note rewritten without transcription errors; empty otherwise")
        String clarifiedText,
        @JsonPropertyDescription("Clarify task: what the note is about, in one sentence; empty otherwise")
        String intent,
        @JsonPropertyDescription("Classify task: id of the listed theme that fits; 0 if none fits or not asked")
        long themeId,
        @JsonPropertyDescription("Classify task: short name of a new theme when themeId is 0; empty otherwise")
        String newTheme) {
}
