// Reads the text layer of a PDF with word positions, or renders its pages as images for recognition.
package io.github.alexbosch3000.familyhub.ocr.internal;

import io.github.alexbosch3000.familyhub.ocr.TextLine;
import io.github.alexbosch3000.familyhub.ocr.Word;
import io.github.alexbosch3000.familyhub.ocr.internal.LineGrouper.PositionedWord;
import io.github.alexbosch3000.familyhub.shared.InvalidRequestException;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import javax.imageio.ImageIO;
import org.jspecify.annotations.Nullable;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.rendering.ImageType;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.pdfbox.text.TextPosition;
import org.springframework.stereotype.Component;

@Component
public class PdfText {

    /** Scanned PDFs are recognised page by page; longer ones are refused to bound the work. */
    public static final int MAX_SCANNED_PAGES = 10;
    private static final int RENDER_DPI = 300;

    /** Lines of the text layer; empty for a scanned PDF, which has none. */
    public List<TextLine> read(byte[] pdf) {
        try (PDDocument document = load(pdf)) {
            WordCollector collector = new WordCollector();
            collector.getText(document);
            return LineGrouper.group(collector.words);
        } catch (IOException e) {
            throw new InvalidRequestException("PDF illisible.");
        }
    }

    /** Each page as a greyscale PNG at 300 dpi, the resolution Tesseract reads best. */
    public List<byte[]> renderPages(byte[] pdf) {
        try (PDDocument document = load(pdf)) {
            if (document.getNumberOfPages() > MAX_SCANNED_PAGES) {
                throw new InvalidRequestException("PDF scanné trop long (" + MAX_SCANNED_PAGES + " pages au plus).");
            }
            PDFRenderer renderer = new PDFRenderer(document);
            List<byte[]> pages = new ArrayList<>();
            for (int i = 0; i < document.getNumberOfPages(); i++) {
                BufferedImage image = renderer.renderImageWithDPI(i, RENDER_DPI, ImageType.GRAY);
                ByteArrayOutputStream png = new ByteArrayOutputStream();
                ImageIO.write(image, "png", png);
                pages.add(png.toByteArray());
            }
            return pages;
        } catch (IOException e) {
            throw new InvalidRequestException("PDF illisible.");
        }
    }

    private static PDDocument load(byte[] pdf) throws IOException {
        return Loader.loadPDF(pdf);
    }

    /** Splits the positioned characters PDFBox reports into words at blank characters. */
    private static final class WordCollector extends PDFTextStripper {

        private final List<PositionedWord> words = new ArrayList<>();

        WordCollector() {
            setSortByPosition(true);
        }

        @Override
        protected void writeString(String text, List<TextPosition> positions) {
            StringBuilder word = new StringBuilder();
            @Nullable TextPosition first = null;
            @Nullable TextPosition last = null;
            for (TextPosition position : positions) {
                String unicode = position.getUnicode();
                if (unicode == null || unicode.isBlank()) {
                    add(word, first, last);
                    word.setLength(0);
                    first = null;
                    continue;
                }
                if (first == null) {
                    first = position;
                }
                last = position;
                word.append(unicode);
            }
            add(word, first, last);
        }

        private void add(StringBuilder word, @Nullable TextPosition first, @Nullable TextPosition last) {
            if (word.isEmpty() || first == null || last == null) {
                return;
            }
            double left = first.getXDirAdj();
            double right = last.getXDirAdj() + last.getWidthDirAdj();
            words.add(new PositionedWord(getCurrentPageNo(), first.getYDirAdj(),
                    new Word(word.toString(), left, right)));
        }
    }
}
