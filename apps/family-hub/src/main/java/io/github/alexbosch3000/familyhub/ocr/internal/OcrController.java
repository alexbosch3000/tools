// Tells the user interface whether this server can read photos, so it hides what would fail.
package io.github.alexbosch3000.familyhub.ocr.internal;

import io.github.alexbosch3000.familyhub.ocr.DocumentReader;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class OcrController {

    private final DocumentReader documents;

    OcrController(DocumentReader documents) {
        this.documents = documents;
    }

    /** @param photos whether photos and scanned PDFs can be read (Tesseract installed with its language) */
    record OcrStatus(boolean photos) {
    }

    @GetMapping("/api/ocr/status")
    OcrStatus status() {
        return new OcrStatus(documents.photosSupported());
    }
}
