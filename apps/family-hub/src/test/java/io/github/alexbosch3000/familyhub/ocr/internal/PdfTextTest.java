// Reading the text layer of a PDF with the position of each word.
package io.github.alexbosch3000.familyhub.ocr.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.github.alexbosch3000.familyhub.ocr.TextLine;
import io.github.alexbosch3000.familyhub.ocr.Word;
import io.github.alexbosch3000.familyhub.shared.InvalidRequestException;
import java.io.ByteArrayOutputStream;
import java.util.List;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.junit.jupiter.api.Test;

class PdfTextTest {

    private final PdfText pdfText = new PdfText();

    static byte[] twoLinePdf() throws Exception {
        try (PDDocument document = new PDDocument()) {
            PDPage page = new PDPage();
            document.addPage(page);
            PDType1Font font = new PDType1Font(Standard14Fonts.FontName.HELVETICA);
            try (PDPageContentStream content = new PDPageContentStream(document, page)) {
                write(content, font, 50, 700, "12/11 CARREFOUR");
                write(content, font, 400, 700, "45,20");
                write(content, font, 50, 680, "SOLDE");
            }
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            document.save(out);
            return out.toByteArray();
        }
    }

    private static void write(PDPageContentStream content, PDType1Font font, float x, float y, String text)
            throws Exception {
        content.beginText();
        content.setFont(font, 12);
        content.newLineAtOffset(x, y);
        content.showText(text);
        content.endText();
    }

    @Test
    void readsWordsWithTheirLeftPositionLineByLine() throws Exception {
        List<TextLine> lines = pdfText.read(twoLinePdf());

        assertThat(lines).extracting(TextLine::text).containsExactly("12/11 CARREFOUR 45,20", "SOLDE");
        List<Word> words = lines.getFirst().words();
        assertThat(Math.round(words.getFirst().left())).isEqualTo(50);
        assertThat(Math.round(words.getLast().left())).isEqualTo(400);
        assertThat(words.get(1).left()).isGreaterThan(words.getFirst().right());
    }

    @Test
    void refusesWhatIsNotAPdf() {
        assertThatThrownBy(() -> pdfText.read("%PDF-garbage".getBytes()))
                .isInstanceOf(InvalidRequestException.class);
    }
}
