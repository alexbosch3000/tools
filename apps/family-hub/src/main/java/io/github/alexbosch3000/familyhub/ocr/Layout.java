// How the text of a document is laid out, which tells Tesseract how to segment the page.
package io.github.alexbosch3000.familyhub.ocr;

public enum Layout {
    /** Rows across columns, such as a bank statement: Tesseract page segmentation mode 6. */
    TABLE(6),
    /** One entry per line, such as a shopping list: Tesseract page segmentation mode 4. */
    LIST(4);

    private final int pageSegmentation;

    Layout(int pageSegmentation) {
        this.pageSegmentation = pageSegmentation;
    }

    public int pageSegmentation() {
        return pageSegmentation;
    }
}
