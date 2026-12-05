// Checks the AI's answer before anything is stored: requested fields only, bounded lengths, known themes, markers.
package io.github.alexbosch3000.voicenotes.assistant;

import java.util.Optional;
import java.util.Set;
import org.jspecify.annotations.Nullable;

/**
 * The answer is untrusted, like the note it comes from. Fields of a task that was not requested are
 * ignored. The clarification is rejected as a whole when the text is too long or when a marker of the
 * redacted values is missing or invented: restoring it would lose or forge personal data. A theme id
 * must be one of the active themes.
 */
final class AnalysisValidator {

    static final int MAX_TITLE = 80;
    static final int MAX_INTENT = 300;
    static final int MAX_NEW_THEME = 40;

    private AnalysisValidator() {
    }

    record Clarification(String text, @Nullable String title, @Nullable String intent) {
    }

    /** @param themeId an active theme; null with or without a proposed new theme */
    record Classification(@Nullable Long themeId, @Nullable String newTheme) {
    }

    /**
     * @param clarification null when not requested, empty or rejected
     * @param rejected      whether a clarification was given but failed validation
     */
    record Result(@Nullable Clarification clarification, boolean rejected, @Nullable Classification classification) {

        Outcome outcome() {
            return rejected ? Outcome.REJECTED : Outcome.OK;
        }
    }

    static Result validate(Analysis answer, Set<AiFeature> features, Set<Long> activeThemes,
            Redactor.Redacted redacted, int maxText) {
        Clarification clarification = null;
        boolean rejected = false;
        if (features.contains(AiFeature.CLARIFY) && !answer.clarifiedText().isBlank()) {
            Optional<String> text = Optional.of(answer.clarifiedText().strip()).filter(t -> t.length() <= maxText)
                    .flatMap(redacted::restoreAll);
            rejected = text.isEmpty();
            clarification = text.map(t -> new Clarification(t, field(answer.title(), MAX_TITLE, redacted),
                    field(answer.intent(), MAX_INTENT, redacted))).orElse(null);
        }
        Classification classification = null;
        if (features.contains(AiFeature.CLASSIFY)) {
            Long themeId = activeThemes.contains(answer.themeId()) ? answer.themeId() : null;
            String newTheme = answer.themeId() == 0 ? field(answer.newTheme(), MAX_NEW_THEME, redacted) : null;
            classification = new Classification(themeId, newTheme);
        }
        return new Result(clarification, rejected, classification);
    }

    /** A short field: stripped, restored, null when empty, too long or holding an invented marker. */
    private static @Nullable String field(String value, int max, Redactor.Redacted redacted) {
        String stripped = value.strip();
        if (stripped.isEmpty() || stripped.length() > max) {
            return null;
        }
        return redacted.restoreSome(stripped).orElse(null);
    }
}
