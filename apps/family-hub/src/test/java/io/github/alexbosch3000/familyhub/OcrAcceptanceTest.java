// Level 2 of the OCR tests: reads every sample with the real Tesseract and reports the recall per file.
package io.github.alexbosch3000.familyhub;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alexbosch3000.familyhub.Samples.Expected;
import io.github.alexbosch3000.familyhub.accounting.internal.PrintedStatementParser;
import io.github.alexbosch3000.familyhub.accounting.internal.StatementSamplesTest;
import io.github.alexbosch3000.familyhub.catalog.CatalogService;
import io.github.alexbosch3000.familyhub.catalog.Item;
import io.github.alexbosch3000.familyhub.ocr.DocumentReader;
import io.github.alexbosch3000.familyhub.ocr.Layout;
import io.github.alexbosch3000.familyhub.ocr.TextLine;
import io.github.alexbosch3000.familyhub.shared.Upload;
import io.github.alexbosch3000.familyhub.shopping.ShoppingSamplesTest;
import io.github.alexbosch3000.familyhub.todo.TodoSamplesTest;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.TestFactory;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;

/**
 * Needs tesseract with its French data on the PATH: {@code make test-ocr}. Skipped in CI. It also reads
 * the private samples (git-ignored) when they are present on this machine.
 */
@EnabledIfEnvironmentVariable(named = "FAMILYHUB_OCR_TESTS", matches = "1")
class OcrAcceptanceTest extends IntegrationTest {

    @Autowired
    private DocumentReader documents;

    @Autowired
    private CatalogService catalog;

    @TestFactory
    Stream<DynamicTest> shoppingLists() {
        List<Item> items = catalog.list(null, null);
        return Samples.documents(Samples.ROOT.resolve("shopping")).stream()
                .map(sample -> check(sample, Layout.LIST,
                        lines -> ShoppingSamplesTest.recall(ShoppingSamplesTest.parse(lines, items),
                                Samples.expected(sample))));
    }

    @TestFactory
    Stream<DynamicTest> todoLists() {
        return Samples.documents(Samples.ROOT.resolve("todo")).stream().map(sample -> check(sample, Layout.LIST,
                lines -> TodoSamplesTest.recall(TodoSamplesTest.parse(lines), Samples.expected(sample))));
    }

    /** Photos and PDFs of statements, the synthetic ones and the real private ones when present. */
    @TestFactory
    Stream<DynamicTest> statements() {
        return Stream.of(Samples.ROOT.resolve("statements"), Samples.ROOT.resolve("private/statements"))
                .flatMap(folder -> Samples.documents(folder).stream())
                .filter(sample -> Files.exists(Samples.sibling(sample, ".expected.csv")))
                .map(sample -> check(sample, Layout.TABLE, lines -> StatementSamplesTest.recall(
                        PrintedStatementParser.parse(lines, LocalDate.now()), Samples.expected(sample))));
    }

    private DynamicTest check(Path sample, Layout layout, Scorer scorer) {
        return DynamicTest.dynamicTest(sample.getFileName().toString(), () -> {
            Upload upload = new Upload(sample.getFileName().toString(), Files.readAllBytes(sample));
            Expected expected = Samples.expected(sample);
            double recall = scorer.recall(documents.read(upload, layout));
            System.out.printf("OCR recall %-40s %.2f (minimum %.2f)%n", sample.getFileName(), recall,
                    expected.minRecall());
            assertThat(recall).isGreaterThanOrEqualTo(expected.minRecall());
        });
    }

    @FunctionalInterface
    interface Scorer {
        double recall(List<TextLine> lines);
    }
}
