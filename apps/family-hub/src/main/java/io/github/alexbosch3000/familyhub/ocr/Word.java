// A word read from a document, with its horizontal extent on the page.
package io.github.alexbosch3000.familyhub.ocr;

/**
 * @param left  left edge, in pixels for a photo and in points for a PDF
 * @param right right edge, in the same unit
 */
public record Word(String text, double left, double right) {

    public double centre() {
        return (left + right) / 2;
    }
}
