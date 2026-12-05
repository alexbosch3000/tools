// Which processing steps a note needs, from its state alone.
package io.github.alexbosch3000.voicenotes.processing;

import io.github.alexbosch3000.voicenotes.notes.Note;
import io.github.alexbosch3000.voicenotes.notes.NoteStatus;
import io.github.alexbosch3000.voicenotes.notes.Stage;

/**
 * Steps run in order, each deciding on the note as the previous one left it: a recording is transcribed,
 * then a note in the inbox without a theme gets a suggestion, once. A note filed at capture time needs no
 * suggestion.
 */
final class ProcessingPlan {

    private ProcessingPlan() {
    }

    static boolean transcribe(Note note) {
        return note.stage() == Stage.RECEIVED;
    }

    static boolean classify(Note note) {
        return note.stage() == Stage.TRANSCRIBED && note.status() == NoteStatus.INBOX && note.themeId() == null
                && note.suggestion() == null;
    }
}
