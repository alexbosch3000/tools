// Reading titles, due dates and priorities from the lines of a to-do list.
package io.github.alexbosch3000.familyhub.todo.internal;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alexbosch3000.familyhub.todo.Priority;
import io.github.alexbosch3000.familyhub.todo.ProposedTask;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;

class TaskTextParserTest {

    /** A Tuesday. */
    private static final LocalDate TODAY = LocalDate.of(2026, 11, 3);

    private static ProposedTask one(String line) {
        List<ProposedTask> tasks = TaskTextParser.parse(List.of(line), TODAY);
        assertThat(tasks).as(line).hasSize(1);
        return tasks.getFirst();
    }

    private static void expect(String line, String title, LocalDateTime due, Priority priority) {
        ProposedTask task = one(line);
        assertThat(task.title()).as(line).isEqualTo(title);
        assertThat(task.dueAt()).as(line).isEqualTo(due);
        assertThat(task.priority()).as(line).isEqualTo(priority);
        assertThat(task.text()).isEqualTo(line);
    }

    @Test
    void readsDueDatesAndRemovesTheWordsIntroducingThem() {
        expect("- Appeler le dentiste avant le 12/11", "Appeler le dentiste", LocalDateTime.of(2026, 11, 12, 18, 0),
                Priority.NORMAL);
        expect("demain : sortir les poubelles", "Sortir les poubelles", LocalDateTime.of(2026, 11, 4, 18, 0),
                Priority.NORMAL);
        expect("Réserver le train lundi", "Réserver le train", LocalDateTime.of(2026, 11, 9, 18, 0), Priority.NORMAL);
        expect("05/01 renouveler l'assurance", "Renouveler l'assurance", LocalDateTime.of(2027, 1, 5, 18, 0),
                Priority.NORMAL);
        expect("Vaccin du chat pour le 20.12.2026", "Vaccin du chat", LocalDateTime.of(2026, 12, 20, 18, 0),
                Priority.NORMAL);
        expect("Ranger le garage aujourd’hui", "Ranger le garage", LocalDateTime.of(2026, 11, 3, 18, 0),
                Priority.NORMAL);
    }

    @Test
    void readsPriorityMarks() {
        expect("Payer la cantine !", "Payer la cantine", null, Priority.HIGH);
        expect("!! Rappeler l'école", "Rappeler l'école", null, Priority.HIGH);
        expect("URGENT : renvoyer le formulaire avant le 10/11", "Renvoyer le formulaire",
                LocalDateTime.of(2026, 11, 10, 18, 0), Priority.HIGH);
    }

    @Test
    void keepsALineWithoutDateAsIsAndIgnoresImpossibleDates() {
        expect("1. Acheter des timbres", "Acheter des timbres", null, Priority.NORMAL);
        expect("[ ] lire 31/02 le contrat", "Lire 31/02 le contrat", null, Priority.NORMAL);
    }

    @Test
    void skipsTasksAlreadyDoneAndLinesWithoutWords() {
        assertThat(TaskTextParser.parse(List.of("[x] déjà fait", "☑ fait aussi", "- ✓ et celle-ci", "~", "", "12/11"),
                TODAY)).isEmpty();
    }
}
