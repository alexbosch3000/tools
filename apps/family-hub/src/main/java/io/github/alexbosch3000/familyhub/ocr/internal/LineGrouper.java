// Groups words positioned on pages into lines, as a reader would: top to bottom, then left to right.
package io.github.alexbosch3000.familyhub.ocr.internal;

import io.github.alexbosch3000.familyhub.ocr.TextLine;
import io.github.alexbosch3000.familyhub.ocr.Word;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

public final class LineGrouper {

    /** Words whose baselines differ by this much or less, in points, belong to the same line. */
    private static final double SAME_LINE = 2;

    private LineGrouper() {
    }

    /** A word with the page and vertical position it was found at. */
    public record PositionedWord(int page, double y, Word word) {
    }

    public static List<TextLine> group(List<PositionedWord> words) {
        List<PositionedWord> sorted = words.stream()
                .sorted(Comparator.comparingInt(PositionedWord::page).thenComparingDouble(PositionedWord::y)
                        .thenComparingDouble(w -> w.word().left()))
                .toList();
        List<TextLine> lines = new ArrayList<>();
        List<Word> current = new ArrayList<>();
        int page = 0;
        double lineY = 0;
        for (PositionedWord word : sorted) {
            if (!current.isEmpty() && (word.page() != page || Math.abs(word.y() - lineY) > SAME_LINE)) {
                lines.add(line(page, current));
                current = new ArrayList<>();
            }
            if (current.isEmpty()) {
                page = word.page();
                lineY = word.y();
            }
            current.add(word.word());
        }
        if (!current.isEmpty()) {
            lines.add(line(page, current));
        }
        return lines;
    }

    private static TextLine line(int page, List<Word> words) {
        return new TextLine(page, words.stream().sorted(Comparator.comparingDouble(Word::left)).toList());
    }
}
