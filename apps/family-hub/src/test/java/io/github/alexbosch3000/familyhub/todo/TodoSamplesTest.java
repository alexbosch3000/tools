// Replays Tesseract's recorded output of each sample to-do list and checks the tasks the parser finds in it.
package io.github.alexbosch3000.familyhub.todo;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alexbosch3000.familyhub.Samples;
import io.github.alexbosch3000.familyhub.Samples.Expected;
import io.github.alexbosch3000.familyhub.ocr.TextLine;
import io.github.alexbosch3000.familyhub.ocr.internal.TsvParser;
import io.github.alexbosch3000.familyhub.todo.internal.TaskTextParser;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.TestFactory;

/** Level 1 of the OCR tests for to-do lists: deterministic, no Tesseract needed. */
public class TodoSamplesTest {

    static final Path FOLDER = Samples.ROOT.resolve("todo");
    /** The day the samples are read as of, so that "demain" or "lundi" give fixed dates. */
    public static final LocalDate TODAY = LocalDate.of(2026, 11, 3);
    private static final DateTimeFormatter DAY_MONTH = DateTimeFormatter.ofPattern("dd/MM");

    public static List<ProposedTask> parse(List<TextLine> lines) {
        return TaskTextParser.parse(lines.stream().map(TextLine::text).toList(), TODAY);
    }

    /** Share of the expected "title;dd/MM or empty;priority or empty (NORMAL)" entries found among the tasks. */
    public static double recall(List<ProposedTask> tasks, Expected expected) {
        return expected.recall(entry -> {
            String[] parts = entry.split(";", -1);
            String due = parts.length > 1 ? parts[1].strip() : "";
            Priority priority = parts.length > 2 && !parts[2].isBlank() ? Priority.valueOf(parts[2].strip())
                    : Priority.NORMAL;
            return tasks.stream().anyMatch(t -> t.title().equalsIgnoreCase(parts[0].strip())
                    && (t.dueAt() == null ? due.isEmpty() : DAY_MONTH.format(t.dueAt()).equals(due))
                    && t.priority() == priority);
        });
    }

    @TestFactory
    Stream<DynamicTest> eachSampleGivesTheExpectedTasks() {
        return Samples.documents(FOLDER).stream().map(photo -> DynamicTest.dynamicTest(
                photo.getFileName().toString(), () -> {
                    Path tsv = Samples.sibling(photo, ".tsv");
                    assertThat(tsv).as("recorded OCR output: run `make ocr-fixtures`").exists();
                    Expected expected = Samples.expected(photo);
                    double recall = recall(parse(TsvParser.parse(Files.readString(tsv))), expected);
                    assertThat(recall).as("recall of %s", photo.getFileName())
                            .isGreaterThanOrEqualTo(expected.minRecall());
                }));
    }
}
