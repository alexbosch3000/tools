// Grouping of positioned words into lines.
package io.github.alexbosch3000.familyhub.ocr.internal;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alexbosch3000.familyhub.ocr.TextLine;
import io.github.alexbosch3000.familyhub.ocr.Word;
import io.github.alexbosch3000.familyhub.ocr.internal.LineGrouper.PositionedWord;
import java.util.List;
import org.junit.jupiter.api.Test;

class LineGrouperTest {

    private static PositionedWord word(int page, double y, String text, double left) {
        return new PositionedWord(page, y, new Word(text, left, left + 10));
    }

    @Test
    void joinsWordsOnTheSameBaselineAndOrdersThemFromLeftToRight() {
        List<TextLine> lines = LineGrouper.group(List.of(
                word(1, 100.5, "CARREFOUR", 80),
                word(1, 100, "12.11", 20),
                word(1, 99, "45,20", 400),
                word(1, 120, "SOLDE", 20),
                word(2, 50, "Page", 20)));

        assertThat(lines).extracting(TextLine::text).containsExactly("12.11 CARREFOUR 45,20", "SOLDE", "Page");
        assertThat(lines).extracting(TextLine::page).containsExactly(1, 1, 2);
    }
}
