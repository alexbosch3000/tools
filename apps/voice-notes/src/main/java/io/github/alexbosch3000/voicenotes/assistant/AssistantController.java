// The "Clarifier avec l'IA" button: analyses a note at the owner's request.
package io.github.alexbosch3000.voicenotes.assistant;

import io.github.alexbosch3000.voicenotes.notes.Note;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class AssistantController {

    private final AssistantService assistant;

    AssistantController(AssistantService assistant) {
        this.assistant = assistant;
    }

    /**
     * Asks the AI for a clarification and, when the note has no theme yet, a theme. {@code 409} when the
     * AI is off, the note is private or the daily quota is reached; {@code 503} when the AI fails.
     */
    @PostMapping("/api/notes/{id}/ai")
    Note analyse(@PathVariable String id) {
        return assistant.analyseOnRequest(id);
    }
}
