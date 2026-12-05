// Steps a note needs: transcription, a local theme suggestion once, then the AI only when it is worth it.
package io.github.alexbosch3000.voicenotes.processing;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alexbosch3000.voicenotes.assistant.AiFeature;
import io.github.alexbosch3000.voicenotes.assistant.AiMode;
import io.github.alexbosch3000.voicenotes.assistant.AiProperties;
import io.github.alexbosch3000.voicenotes.notes.Note;
import io.github.alexbosch3000.voicenotes.notes.NoteSource;
import io.github.alexbosch3000.voicenotes.notes.NoteStatus;
import io.github.alexbosch3000.voicenotes.notes.Stage;
import io.github.alexbosch3000.voicenotes.notes.Suggestion;
import io.github.alexbosch3000.voicenotes.notes.SuggestionSource;
import io.github.alexbosch3000.voicenotes.processing.ProcessingPlan.AiPlan;
import java.time.Duration;
import java.time.Instant;
import java.util.EnumSet;
import java.util.Set;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;

class ProcessingPlanTest {

    private static Note note(Stage stage, NoteStatus status, @Nullable Long themeId, @Nullable Suggestion suggestion) {
        return new Note("n", NoteSource.AUDIO, Instant.EPOCH, stage, status, false, "texte", "texte", null, themeId,
                true, 0, null, suggestion);
    }

    @Test
    void aRecordingIsTranscribedFirst() {
        Note received = note(Stage.RECEIVED, NoteStatus.INBOX, null, null);

        assertThat(ProcessingPlan.transcribe(received)).isTrue();
        assertThat(ProcessingPlan.classify(received)).isFalse();
        assertThat(ProcessingPlan.transcribe(note(Stage.FAILED, NoteStatus.INBOX, null, null))).isFalse();
    }

    @Test
    void aTranscribedNoteInTheInboxGetsOneSuggestion() {
        assertThat(ProcessingPlan.classify(note(Stage.TRANSCRIBED, NoteStatus.INBOX, null, null))).isTrue();
        assertThat(ProcessingPlan.classify(note(Stage.TRANSCRIBED, NoteStatus.INBOX, null, NOTHING)))
                .as("already suggested, even if nothing was found").isFalse();
    }

    @Test
    void aNoteWithATheme_orOutOfTheInbox_needsNoSuggestion() {
        assertThat(ProcessingPlan.classify(note(Stage.TRANSCRIBED, NoteStatus.FILED, 1L, null))).isFalse();
        assertThat(ProcessingPlan.classify(note(Stage.TRANSCRIBED, NoteStatus.INBOX, 1L, null))).isFalse();
        assertThat(ProcessingPlan.classify(note(Stage.TRANSCRIBED, NoteStatus.ARCHIVED, null, null))).isFalse();
    }

    private static final Suggestion NOTHING = new Suggestion(null, null, null, null, null, null);
    private static final Suggestion FOUND = new Suggestion(1L, SuggestionSource.RULE, null, null, null, null);

    private static AiProperties ai(AiMode clarify, AiMode classify) {
        return new AiProperties(true, clarify, classify, "claude-haiku-5-5", "low", 2048, 3, 10, true,
                Duration.ofSeconds(60), "key", null);
    }

    private static Note transcribed(String text, boolean noAi, @Nullable Suggestion suggestion) {
        return new Note("n", NoteSource.AUDIO, Instant.EPOCH, Stage.TRANSCRIBED, NoteStatus.INBOX, noAi, text, text,
                null, null, true, 1, null, suggestion);
    }

    private static final Note LONG_ENOUGH = transcribed("trois mots ici", false, NOTHING);

    @Test
    void theAiIsAskedBothTasksInOneCall_onlyWhenAutomatic() {
        assertThat(ProcessingPlan.ai(LONG_ENOUGH, ai(AiMode.AUTO, AiMode.AUTO), true, 0))
                .isEqualTo(new AiPlan(EnumSet.allOf(AiFeature.class), null));
        assertThat(ProcessingPlan.ai(LONG_ENOUGH, ai(AiMode.MANUAL, AiMode.AUTO), true, 0))
                .isEqualTo(new AiPlan(Set.of(AiFeature.CLASSIFY), null));
        assertThat(ProcessingPlan.ai(LONG_ENOUGH, ai(AiMode.MANUAL, AiMode.OFF), true, 0)).isEqualTo(AiPlan.NONE);
    }

    @Test
    void aThemeFoundLocallyIsNotAskedAgain() {
        Note found = transcribed("trois mots ici", false, FOUND);

        assertThat(ProcessingPlan.ai(found, ai(AiMode.OFF, AiMode.AUTO), true, 0))
                .isEqualTo(AiPlan.skip("classified_locally"));
        assertThat(ProcessingPlan.ai(found, ai(AiMode.AUTO, AiMode.AUTO), true, 0))
                .isEqualTo(new AiPlan(Set.of(AiFeature.CLARIFY), null));
    }

    @Test
    void aDisabledAi_aPrivateOrShortNote_orAReachedQuotaSendNothing() {
        AiProperties auto = ai(AiMode.AUTO, AiMode.AUTO);

        assertThat(ProcessingPlan.ai(LONG_ENOUGH, auto, false, 0)).isEqualTo(AiPlan.NONE);
        assertThat(ProcessingPlan.ai(transcribed("trois mots ici", true, NOTHING), auto, true, 0))
                .isEqualTo(AiPlan.skip("private"));
        assertThat(ProcessingPlan.ai(transcribed("deux mots", false, NOTHING), auto, true, 0))
                .isEqualTo(AiPlan.skip("short"));
        assertThat(ProcessingPlan.ai(LONG_ENOUGH, auto, true, 10)).isEqualTo(AiPlan.skip("quota"));
    }
}
