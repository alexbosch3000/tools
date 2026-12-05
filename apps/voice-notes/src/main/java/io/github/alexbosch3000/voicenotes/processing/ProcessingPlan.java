// Which processing steps a note needs, from its state and the AI settings.
package io.github.alexbosch3000.voicenotes.processing;

import io.github.alexbosch3000.voicenotes.assistant.AiFeature;
import io.github.alexbosch3000.voicenotes.assistant.AiMode;
import io.github.alexbosch3000.voicenotes.assistant.AiProperties;
import io.github.alexbosch3000.voicenotes.notes.Note;
import io.github.alexbosch3000.voicenotes.notes.NoteStatus;
import io.github.alexbosch3000.voicenotes.notes.Stage;
import java.util.EnumSet;
import java.util.Set;
import org.jspecify.annotations.Nullable;

/**
 * Steps run in order, each deciding on the note as the previous one left it: a recording is transcribed,
 * then a note in the inbox without a theme gets a local suggestion, once, then possibly the AI, right
 * after the local suggestion and never again automatically. A note filed at capture time needs none of
 * them.
 */
final class ProcessingPlan {

    private ProcessingPlan() {
    }

    static boolean transcribe(Note note) {
        return note.stage() == Stage.RECEIVED;
    }

    /**
     * @param features what to ask the AI, in one call; empty when it is not called
     * @param skipped  why a note was not sent although a feature is automatic, for the metrics; null otherwise
     */
    record AiPlan(Set<AiFeature> features, @Nullable String skipped) {

        static final AiPlan NONE = new AiPlan(Set.of(), null);

        static AiPlan skip(String reason) {
            return new AiPlan(Set.of(), reason);
        }
    }

    /**
     * The AI clarifies when AI_CLARIFY=auto, and suggests a theme when AI_CLASSIFY=auto and the local steps
     * found none, in one call; never for a private or short note, nor once the daily quota is reached.
     *
     * @param enabled     whether the AI may be called at all
     * @param callsToday  AI calls made today
     */
    static AiPlan ai(Note note, AiProperties ai, boolean enabled, int callsToday) {
        if (!enabled || note.stage() != Stage.TRANSCRIBED || note.status() != NoteStatus.INBOX) {
            return AiPlan.NONE;
        }
        boolean classifiedLocally = note.themeId() != null
                || note.suggestion() != null && note.suggestion().themeId() != null;
        Set<AiFeature> features = EnumSet.noneOf(AiFeature.class);
        if (ai.clarify() == AiMode.AUTO) {
            features.add(AiFeature.CLARIFY);
        }
        if (ai.classify() == AiMode.AUTO && !classifiedLocally) {
            features.add(AiFeature.CLASSIFY);
        }
        if (features.isEmpty()) {
            return ai.classify() == AiMode.AUTO ? AiPlan.skip("classified_locally") : AiPlan.NONE;
        }
        String text = note.text() == null ? "" : note.text().strip();
        if (note.noAi()) {
            return AiPlan.skip("private");
        }
        if (text.isEmpty() || text.split("\\s+").length < ai.minWords()) {
            return AiPlan.skip("short");
        }
        if (callsToday >= ai.maxCallsPerDay()) {
            return AiPlan.skip("quota");
        }
        return new AiPlan(features, null);
    }

    static boolean classify(Note note) {
        return note.stage() == Stage.TRANSCRIBED && note.status() == NoteStatus.INBOX && note.themeId() == null
                && note.suggestion() == null;
    }
}
