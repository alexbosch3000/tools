// Public API of the ocr module: the lines of a photo or a PDF, read on the server itself.
package io.github.alexbosch3000.familyhub.ocr;

import io.github.alexbosch3000.familyhub.ocr.internal.PdfText;
import io.github.alexbosch3000.familyhub.ocr.internal.Tesseract;
import io.github.alexbosch3000.familyhub.shared.InvalidRequestException;
import io.github.alexbosch3000.familyhub.shared.Telemetry;
import io.github.alexbosch3000.familyhub.shared.Upload;
import io.micrometer.core.instrument.Counter;
import io.opentelemetry.instrumentation.annotations.WithSpan;
import java.util.ArrayList;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * A PDF with a text layer (a bank statement downloaded as PDF) is read exactly; a scanned PDF and a
 * photo go through Tesseract. The text read is never logged: it may hold personal data.
 */
@Service
public class DocumentReader {

    private static final Logger LOG = LoggerFactory.getLogger(DocumentReader.class);

    private final Tesseract tesseract;
    private final PdfText pdfText;

    DocumentReader(Tesseract tesseract, PdfText pdfText) {
        this.tesseract = tesseract;
        this.pdfText = pdfText;
    }

    /** Whether photos and scanned PDFs can be read here; PDFs with a text layer always can. */
    public boolean photosSupported() {
        return tesseract.available();
    }

    @WithSpan
    public List<TextLine> read(Upload upload, Layout layout) {
        String source = upload.isPdf() ? "pdf_text" : upload.isImage() ? "photo" : "other";
        long start = System.nanoTime();
        try {
            List<TextLine> lines;
            if (upload.isPdf()) {
                lines = pdfText.read(upload.bytes());
                if (lines.isEmpty()) {
                    source = "pdf_scan";
                    lines = recognizePages(pdfText.renderPages(upload.bytes()), layout);
                }
            } else if (upload.isImage()) {
                lines = tesseract.recognize(upload.bytes(), layout);
            } else {
                throw new InvalidRequestException("Format non pris en charge : photo (JPEG, PNG, WebP) ou PDF.");
            }
            count(source, "success");
            LOG.atInfo().addKeyValue("ocr.source", source).addKeyValue("ocr.lines", lines.size())
                    .addKeyValue("ocr.duration_ms", (System.nanoTime() - start) / 1_000_000).log("Document read");
            return lines;
        } catch (RuntimeException e) {
            count(source, "failure");
            throw e;
        }
    }

    private List<TextLine> recognizePages(List<byte[]> pages, Layout layout) {
        List<TextLine> lines = new ArrayList<>();
        for (int i = 0; i < pages.size(); i++) {
            int page = i + 1;
            tesseract.recognize(pages.get(i), layout).forEach(line -> lines.add(new TextLine(page, line.words())));
        }
        return lines;
    }

    private static void count(String source, String outcome) {
        Counter.builder(Telemetry.PREFIX + "ocr.reads").description("Documents read by the OCR")
                .tag("source", source).tag("outcome", outcome).register(Telemetry.registry()).increment();
    }
}
