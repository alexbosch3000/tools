// The AI's answer is checked: only requested fields, known themes, bounded lengths, markers kept.
package io.github.alexbosch3000.voicenotes.assistant;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.EnumSet;
import java.util.Set;
import org.junit.jupiter.api.Test;

class AnalysisValidatorTest {

    private static final Set<AiFeature> BOTH = EnumSet.allOf(AiFeature.class);
    private static final Set<Long> THEMES = Set.of(3L, 7L);
    private static final Redactor.Redacted REDACTED = Redactor.redact("appeler le 06 12 34 56 78 demain");

    private static AnalysisValidator.Result validate(Analysis answer, Set<AiFeature> features) {
        return AnalysisValidator.validate(answer, features, THEMES, REDACTED, 100);
    }

    @Test
    void aValidAnswerIsRestoredAndKept() {
        AnalysisValidator.Result result = validate(new Analysis("  Appel [TEL_1] ", "Appeler le [TEL_1] demain.",
                "Ne pas oublier un appel.", 3, "ignored"), BOTH);

        assertThat(result.outcome()).isEqualTo(Outcome.OK);
        assertThat(result.clarification()).isEqualTo(new AnalysisValidator.Clarification(
                "Appeler le 06 12 34 56 78 demain.", "Appel 06 12 34 56 78", "Ne pas oublier un appel."));
        assertThat(result.classification()).isEqualTo(new AnalysisValidator.Classification(3L, null));
    }

    @Test
    void aClarificationThatLosesAMarkerIsRejected() {
        AnalysisValidator.Result result = validate(new Analysis("Appel", "Appeler demain.", "", 7, ""), BOTH);

        assertThat(result.outcome()).isEqualTo(Outcome.REJECTED);
        assertThat(result.clarification()).isNull();
        assertThat(result.classification()).isEqualTo(new AnalysisValidator.Classification(7L, null));
    }

    @Test
    void aTooLongTextIsRejected_andTooLongShortFieldsDropped() {
        assertThat(validate(new Analysis("t", "x".repeat(101), "", 0, ""), BOTH).rejected()).isTrue();

        AnalysisValidator.Clarification kept = validate(new Analysis("t".repeat(81), "Appeler [TEL_1].",
                "i".repeat(301), 0, ""), BOTH).clarification();
        assertThat(kept).isEqualTo(new AnalysisValidator.Clarification("Appeler 06 12 34 56 78.", null, null));
    }

    @Test
    void anUnknownThemeIsIgnored_andANewThemeOnlyWhenNoneFits() {
        assertThat(validate(new Analysis("", "", "", 99, "Bricolage"), BOTH).classification())
                .isEqualTo(new AnalysisValidator.Classification(null, null));
        assertThat(validate(new Analysis("", "", "", 0, " Bricolage "), BOTH).classification())
                .isEqualTo(new AnalysisValidator.Classification(null, "Bricolage"));
        assertThat(validate(new Analysis("", "", "", 0, "x".repeat(41)), BOTH).classification())
                .isEqualTo(new AnalysisValidator.Classification(null, null));
    }

    @Test
    void fieldsOfTasksNotRequestedAreIgnored() {
        AnalysisValidator.Result clarifyOnly = validate(new Analysis("T", "Appeler [TEL_1].", "", 3, ""),
                Set.of(AiFeature.CLARIFY));
        assertThat(clarifyOnly.classification()).isNull();
        assertThat(clarifyOnly.clarification()).isNotNull();

        AnalysisValidator.Result classifyOnly = validate(new Analysis("T", "Appeler [TEL_1].", "", 3, ""),
                Set.of(AiFeature.CLASSIFY));
        assertThat(classifyOnly.clarification()).isNull();
        assertThat(classifyOnly.outcome()).isEqualTo(Outcome.OK);
    }
}
