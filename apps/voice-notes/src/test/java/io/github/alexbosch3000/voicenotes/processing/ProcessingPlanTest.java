// Steps a note needs: transcription for a recording, then a theme suggestion once, for a note in the inbox.
package io.github.alexbosch3000.voicenotes.processing;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alexbosch3000.voicenotes.notes.Note;
import io.github.alexbosch3000.voicenotes.notes.NoteSource;
import io.github.alexbosch3000.voicenotes.notes.NoteStatus;
import io.github.alexbosch3000.voicenotes.notes.Stage;
import io.github.alexbosch3000.voicenotes.notes.Suggestion;
import java.time.Instant;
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
        assertThat(ProcessingPlan.classify(note(Stage.TRANSCRIBED, NoteStatus.INBOX, null, new Suggestion(null, null))))
                .as("already suggested, even if nothing was found").isFalse();
    }

    @Test
    void aNoteWithATheme_orOutOfTheInbox_needsNoSuggestion() {
        assertThat(ProcessingPlan.classify(note(Stage.TRANSCRIBED, NoteStatus.FILED, 1L, null))).isFalse();
        assertThat(ProcessingPlan.classify(note(Stage.TRANSCRIBED, NoteStatus.INBOX, 1L, null))).isFalse();
        assertThat(ProcessingPlan.classify(note(Stage.TRANSCRIBED, NoteStatus.ARCHIVED, null, null))).isFalse();
    }
}
