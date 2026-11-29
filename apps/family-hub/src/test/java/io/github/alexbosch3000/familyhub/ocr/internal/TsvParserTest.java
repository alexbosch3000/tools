// Parsing of Tesseract TSV output into lines of words.
package io.github.alexbosch3000.familyhub.ocr.internal;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alexbosch3000.familyhub.ocr.TextLine;
import io.github.alexbosch3000.familyhub.ocr.Word;
import java.util.List;
import org.junit.jupiter.api.Test;

class TsvParserTest {

    private static final String TSV = """
            level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext
            1\t1\t0\t0\t0\t0\t0\t0\t1000\t800\t-1\t
            4\t1\t1\t1\t1\t0\t40\t30\t300\t40\t-1\t
            5\t1\t1\t1\t1\t1\t40\t30\t20\t40\t91.5\t2
            5\t1\t1\t1\t1\t2\t70\t30\t40\t40\t88\tkg
            5\t1\t1\t1\t1\t3\t120\t30\t100\t40\t95\tpommes
            5\t1\t1\t1\t2\t1\t40\t90\t60\t40\t90\tlait
            5\t1\t1\t1\t2\t2\t110\t90\t10\t40\t-1\t\s
            5\t1\t2\t1\t1\t1\t40\t200\t70\t40\t93\tBeurre
            """;

    @Test
    void groupsWordsByLineInReadingOrder() {
        List<TextLine> lines = TsvParser.parse(TSV);

        assertThat(lines).extracting(TextLine::text).containsExactly("2 kg pommes", "lait", "Beurre");
        assertThat(lines.getFirst().words().get(2)).isEqualTo(new Word("pommes", 120, 220));
        assertThat(lines).extracting(TextLine::page).containsOnly(1);
    }

    @Test
    void ignoresHeaderOnlyOutput() {
        assertThat(TsvParser.parse("level\tpage_num\n")).isEmpty();
    }
}
