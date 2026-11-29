// Replays Tesseract's recorded output of each sample shopping list and checks what the parser finds in it.
package io.github.alexbosch3000.familyhub.shopping;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alexbosch3000.familyhub.IntegrationTest;
import io.github.alexbosch3000.familyhub.Samples;
import io.github.alexbosch3000.familyhub.Samples.Expected;
import io.github.alexbosch3000.familyhub.catalog.CatalogService;
import io.github.alexbosch3000.familyhub.catalog.Item;
import io.github.alexbosch3000.familyhub.ocr.TextLine;
import io.github.alexbosch3000.familyhub.ocr.internal.TsvParser;
import io.github.alexbosch3000.familyhub.shopping.internal.ListTextParser;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.TestFactory;
import org.springframework.beans.factory.annotation.Autowired;

/** Level 1 of the OCR tests: deterministic, no Tesseract needed (`make ocr-fixtures` records the .tsv files). */
public class ShoppingSamplesTest extends IntegrationTest {

    static final Path FOLDER = Samples.ROOT.resolve("shopping");

    @Autowired
    private CatalogService catalog;

    /** Share of the expected "quantity;UNIT;name" entries found among the proposals. */
    public static double recall(List<ProposedLine> proposals, Expected expected) {
        return expected.recall(entry -> {
            String[] parts = entry.split(";", 3);
            double quantity = Double.parseDouble(parts[0].replace(',', '.'));
            return proposals.stream().anyMatch(p -> p.name().equalsIgnoreCase(parts[2].strip())
                    && p.unit().name().equals(parts[1].strip()) && Math.abs(p.quantity() - quantity) < 1e-9);
        });
    }

    public static List<ProposedLine> parse(List<TextLine> lines, List<Item> catalog) {
        return ListTextParser.parse(lines.stream().map(TextLine::text).toList(), catalog);
    }

    @TestFactory
    Stream<DynamicTest> eachSampleGivesTheExpectedItems() {
        List<Item> items = catalog.list(null, null);
        return Samples.documents(FOLDER).stream().map(photo -> DynamicTest.dynamicTest(
                photo.getFileName().toString(), () -> {
                    Path tsv = Samples.sibling(photo, ".tsv");
                    assertThat(tsv).as("recorded OCR output: run `make ocr-fixtures`").exists();
                    Expected expected = Samples.expected(photo);
                    double recall = recall(parse(TsvParser.parse(Files.readString(tsv)), items), expected);
                    assertThat(recall).as("recall of %s", photo.getFileName())
                            .isGreaterThanOrEqualTo(expected.minRecall());
                }));
    }
}
