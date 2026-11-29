// Turns the TSV output of Tesseract into lines of words.
package io.github.alexbosch3000.familyhub.ocr.internal;

import io.github.alexbosch3000.familyhub.ocr.TextLine;
import io.github.alexbosch3000.familyhub.ocr.Word;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Tesseract TSV columns: level, page_num, block_num, par_num, line_num, word_num, left, top, width,
 * height, conf, text. Level 5 rows are words; a confidence of -1 marks a row without text.
 */
public final class TsvParser {

    private static final int WORD_LEVEL = 5;

    private TsvParser() {
    }

    /** Lines in reading order: by page, block, paragraph, then line, as Tesseract numbers them. */
    public static List<TextLine> parse(String tsv) {
        Map<String, List<Word>> lines = new LinkedHashMap<>();
        Map<String, Integer> pages = new LinkedHashMap<>();
        String[] rows = tsv.split("\\R");
        for (int i = 1; i < rows.length; i++) {
            String[] cells = rows[i].split("\t", -1);
            if (cells.length < 12 || !isInteger(cells[0]) || Integer.parseInt(cells[0]) != WORD_LEVEL) {
                continue;
            }
            String text = cells[11].strip();
            if (text.isEmpty() || cells[10].strip().equals("-1")) {
                continue;
            }
            String key = cells[1] + '/' + cells[2] + '/' + cells[3] + '/' + cells[4];
            double left = Double.parseDouble(cells[6]);
            double width = Double.parseDouble(cells[8]);
            lines.computeIfAbsent(key, k -> new ArrayList<>()).add(new Word(text, left, left + width));
            pages.putIfAbsent(key, Integer.parseInt(cells[1]));
        }
        List<TextLine> result = new ArrayList<>();
        lines.forEach((key, words) -> result.add(new TextLine(pages.get(key), words)));
        return result;
    }

    private static boolean isInteger(String cell) {
        return !cell.isEmpty() && cell.chars().allMatch(Character::isDigit);
    }
}
