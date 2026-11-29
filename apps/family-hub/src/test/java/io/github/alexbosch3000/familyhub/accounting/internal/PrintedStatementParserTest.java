// Reading printed bank statements from positioned words: columns, continuations, split thousands, years.
package io.github.alexbosch3000.familyhub.accounting.internal;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alexbosch3000.familyhub.accounting.Direction;
import io.github.alexbosch3000.familyhub.ocr.TextLine;
import io.github.alexbosch3000.familyhub.ocr.Word;
import io.github.alexbosch3000.familyhub.ocr.internal.PdfText;
import java.io.ByteArrayOutputStream;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.junit.jupiter.api.Test;

class PrintedStatementParserTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 11, 29);

    /** A row of words, each given as its text and left position, 8 units wide per character. */
    private static TextLine row(Object... textsAndLefts) {
        List<Word> words = new ArrayList<>();
        for (int i = 0; i < textsAndLefts.length; i += 2) {
            String text = (String) textsAndLefts[i];
            double left = ((Number) textsAndLefts[i + 1]).doubleValue();
            words.add(new Word(text, left, left + 8 * text.length()));
        }
        return new TextLine(1, words);
    }

    private static final TextLine HEADER = row("Date", 10, "Libellé", 120, "Débit", 500, "Crédit", 600);

    @Test
    void readsOperationsWithTheirColumnContinuationsAndSplitThousands() {
        List<StatementLine> lines = PrintedStatementParser.parse(List.of(
                row("Relevé", 10, "au", 70, "30.11.2026", 100),
                HEADER,
                row("ANCIEN", 120, "SOLDE", 180, "1", 600, "520,40", 610),
                row("03.11", 10, "03.11", 60, "CB", 120, "CARREFOUR", 150, "102", 250, "45,20", 500),
                row("05.11", 10, "PRLV", 120, "EDF", 160, "78,00", 500),
                row("PARTICULIERS", 120, "ECH/051126", 230),
                row("10.11", 10, "VIR", 120, "SALAIRE", 160, "2", 590, "345,67", 600),
                row("TOTAL", 120, "123,20", 500, "2", 590, "345,67", 600)), TODAY);

        assertThat(lines).containsExactly(
                new StatementLine(LocalDate.of(2026, 11, 3), "CB CARREFOUR 102", 4520, Direction.EXPENSE, null),
                new StatementLine(LocalDate.of(2026, 11, 5), "PRLV EDF PARTICULIERS ECH/051126", 7800,
                        Direction.EXPENSE, null),
                new StatementLine(LocalDate.of(2026, 11, 10), "VIR SALAIRE", 234567, Direction.INCOME, null));
    }

    @Test
    void givesDecemberOperationsOfAJanuaryStatementThePreviousYear() {
        List<StatementLine> lines = PrintedStatementParser.parse(List.of(
                row("Relevé", 10, "au", 70, "05/01/2027", 100), HEADER,
                row("30/12", 10, "CB", 120, "FNAC", 150, "59,90", 500),
                row("02/01", 10, "CB", 120, "LIDL", 150, "20,00", 500)), TODAY);

        assertThat(lines).extracting(StatementLine::day)
                .containsExactly(LocalDate.of(2026, 12, 30), LocalDate.of(2027, 1, 2));
    }

    @Test
    void readsAmountsOnTheRowAfterTheDateAndOcrDigitConfusions() {
        List<StatementLine> lines = PrintedStatementParser.parse(List.of(
                row("O5.11", 10, "PRLV", 120, "ASSURANCE", 160),
                row("HABITATION", 120, "31,00", 500)), TODAY);

        assertThat(lines).containsExactly(new StatementLine(LocalDate.of(2026, 11, 5), "PRLV ASSURANCE HABITATION",
                3100, Direction.EXPENSE, null));
    }

    @Test
    void readsAPdfStatementThroughItsTextLayer() throws Exception {
        byte[] pdf;
        try (PDDocument document = new PDDocument()) {
            PDPage page = new PDPage();
            document.addPage(page);
            PDType1Font font = new PDType1Font(Standard14Fonts.FontName.HELVETICA);
            try (PDPageContentStream content = new PDPageContentStream(document, page)) {
                Object[][] cells = {{"Releve au 30.11.2026", 50, 750}, {"Date", 50, 720}, {"Libelle", 110, 720},
                    {"Debit", 400, 720}, {"Credit", 480, 720}, {"28.11", 50, 700}, {"VIR SEPA CAF", 110, 700},
                    {"312,00", 480, 700}, {"29.11", 50, 680}, {"CB PICARD", 110, 680}, {"23,15", 400, 680}};
                for (Object[] cell : cells) {
                    content.beginText();
                    content.setFont(font, 10);
                    content.newLineAtOffset((int) cell[1], (int) cell[2]);
                    content.showText((String) cell[0]);
                    content.endText();
                }
            }
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            document.save(out);
            pdf = out.toByteArray();
        }

        List<StatementLine> lines = PrintedStatementParser.parse(new PdfText().read(pdf), TODAY);

        assertThat(lines).containsExactly(
                new StatementLine(LocalDate.of(2026, 11, 28), "VIR SEPA CAF", 31200, Direction.INCOME, null),
                new StatementLine(LocalDate.of(2026, 11, 29), "CB PICARD", 2315, Direction.EXPENSE, null));
    }
}
