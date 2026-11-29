// Reads the synthetic statement samples (OFX, CSV, and a printed one replayed from its recorded OCR output).
package io.github.alexbosch3000.familyhub.accounting.internal;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alexbosch3000.familyhub.Samples;
import io.github.alexbosch3000.familyhub.Samples.Expected;
import io.github.alexbosch3000.familyhub.accounting.Direction;
import io.github.alexbosch3000.familyhub.ocr.internal.TsvParser;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.stream.Stream;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.TestFactory;

/**
 * The samples are synthetic: same layout, columns, encoding and header lines as real exports, with
 * invented merchants, amounts and account. Real statements stay in the git-ignored private folder.
 */
public class StatementSamplesTest {

    static final Path FOLDER = Samples.ROOT.resolve("statements");
    private static final LocalDate TODAY = LocalDate.of(2026, 11, 29);

    /** Share of the expected "day;amountCents;DIRECTION;label fragment" entries found among the lines. */
    public static double recall(List<StatementLine> lines, Expected expected) {
        return expected.recall(entry -> {
            String[] parts = entry.split(";", 4);
            LocalDate day = LocalDate.parse(parts[0]);
            long cents = Long.parseLong(parts[1]);
            Direction direction = Direction.valueOf(parts[2]);
            String fragment = parts[3].toUpperCase(Locale.FRENCH);
            return lines.stream().anyMatch(l -> l.day().equals(day) && l.amountCents() == cents
                    && l.direction() == direction && l.label().toUpperCase(Locale.FRENCH).contains(fragment));
        });
    }

    @TestFactory
    Stream<DynamicTest> eachSampleGivesTheExpectedOperations() throws Exception {
        try (Stream<Path> files = Files.list(FOLDER)) {
            return files.filter(f -> f.toString().matches(".*(?<!expected)\\.(ofx|csv|jpg)$")).sorted().toList()
                    .stream().map(file -> DynamicTest.dynamicTest(file.getFileName().toString(), () -> {
                        Expected expected = Samples.expected(file);
                        assertThat(recall(read(file), expected)).as(file.getFileName().toString())
                                .isGreaterThanOrEqualTo(expected.minRecall());
                    }));
        }
    }

    /** OFX and CSV are parsed from the file; a photo is replayed from its recorded Tesseract output. */
    private static List<StatementLine> read(Path file) throws Exception {
        String name = file.getFileName().toString();
        if (name.endsWith(".ofx")) {
            return OfxParser.parse(Files.readAllBytes(file));
        }
        if (name.endsWith(".csv")) {
            return CsvStatementParser.parse(Files.readAllBytes(file));
        }
        return PrintedStatementParser.parse(TsvParser.parse(Files.readString(Samples.sibling(file, ".tsv"))), TODAY);
    }
}
