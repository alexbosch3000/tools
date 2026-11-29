// A line of a document as read: its words from left to right.
package io.github.alexbosch3000.familyhub.ocr;

import java.util.List;
import java.util.stream.Collectors;

/** @param page page number, from 1 */
public record TextLine(int page, List<Word> words) {

    public TextLine {
        words = List.copyOf(words);
    }

    /** The words joined by a single space. */
    public String text() {
        return words.stream().map(Word::text).collect(Collectors.joining(" "));
    }
}
