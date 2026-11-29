// Reads the operations of a printed bank statement: the text layer of a PDF statement, or a photo of a paper one.
package io.github.alexbosch3000.familyhub.accounting.internal;

import io.github.alexbosch3000.familyhub.accounting.Direction;
import io.github.alexbosch3000.familyhub.ocr.TextLine;
import io.github.alexbosch3000.familyhub.ocr.Word;
import java.text.Normalizer;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;

/**
 * French statements print one operation per row: the date ("12.11" or "12/11", sometimes followed by
 * the value date), the label, possibly continued on the next rows, then the amount in a debit or a
 * credit column. The column under which the amount stands, found from the "Débit" and "Crédit"
 * headers, gives its direction. Dates have no year: the statement's own closing date gives it.
 */
public final class PrintedStatementParser {

    private static final Pattern FULL_DATE = Pattern.compile("(\\d{2})[./](\\d{2})[./](\\d{4})");
    private static final Pattern SHORT_DATE = Pattern.compile("^(\\d{2})[./](\\d{2})(?:[./]\\d{2,4})?$");
    private static final Pattern AMOUNT = Pattern.compile("^\\d{1,3}(?:[\\s.\\u00A0\\u202F]?\\d{3})*,\\d{2}$");
    private static final Pattern THOUSANDS = Pattern.compile("^\\d{1,3}$");
    private static final List<String> SKIPPED = List.of("SOLDE", "TOTAL", "REPORT", "ANCIEN", "NOUVEAU");
    /** A date more than this after the closing date belongs to the previous year (December on a January statement). */
    private static final int YEAR_TOLERANCE_DAYS = 7;

    private PrintedStatementParser() {
    }

    /** An operation being read: its label grows with continuation rows until the next operation. */
    private static final class Pending {
        private final int dayOfMonth;
        private final int month;
        private final StringBuilder label = new StringBuilder();
        private @Nullable Long cents;
        private Direction direction = Direction.EXPENSE;

        Pending(int dayOfMonth, int month) {
            this.dayOfMonth = dayOfMonth;
            this.month = month;
        }
    }

    public static List<StatementLine> parse(List<TextLine> lines, LocalDate today) {
        LocalDate closing = closingDate(lines, today);
        double debitCentre = Double.NaN;
        double creditCentre = Double.NaN;
        List<StatementLine> result = new ArrayList<>();
        @Nullable Pending pending = null;
        for (TextLine line : lines) {
            List<Word> words = line.words().stream().map(w -> new Word(w.text().replace("€", "").strip(),
                    w.left(), w.right())).filter(w -> !w.text().isEmpty()).toList();
            if (words.isEmpty()) {
                continue;
            }
            String first = ascii(words.getFirst().text());
            Word debit = header(words, "DEBIT");
            Word credit = header(words, "CREDIT");
            if (debit != null && credit != null) {
                debitCentre = debit.centre();
                creditCentre = credit.centre();
                continue;
            }
            if (SKIPPED.stream().anyMatch(first::startsWith)) {
                pending = close(pending, closing, result);
                continue;
            }
            Matcher date = SHORT_DATE.matcher(digits(words.getFirst().text()));
            int amountEnd = amountIndex(words);
            int amountStart = amountEnd;
            if (amountEnd > 0 && splitThousands(words.get(amountEnd - 1), words.get(amountEnd))
                    && (!date.matches() || amountEnd - 1 > 0)) {
                amountStart = amountEnd - 1;
            }
            if (date.matches()) {
                pending = close(pending, closing, result);
                pending = new Pending(Integer.parseInt(date.group(1)), Integer.parseInt(date.group(2)));
                int from = 1;
                if (words.size() > 1 && SHORT_DATE.matcher(digits(words.get(1).text())).matches()) {
                    from = 2;
                }
                int to = amountStart >= from ? amountStart : words.size();
                append(pending, words.subList(from, to));
            } else if (pending != null) {
                int to = amountStart >= 0 && pending.cents == null ? amountStart : words.size();
                append(pending, words.subList(0, to));
            }
            if (pending != null && pending.cents == null && amountEnd >= 0) {
                Word amountWord = words.get(amountEnd);
                String digits = words.subList(amountStart, amountEnd + 1).stream().map(Word::text)
                        .reduce("", String::concat);
                pending.cents = Amounts.cents(digits);
                double centre = (words.get(amountStart).left() + amountWord.right()) / 2;
                boolean nearerCredit = !Double.isNaN(creditCentre)
                        && Math.abs(centre - creditCentre) < Math.abs(centre - debitCentre);
                pending.direction = nearerCredit ? Direction.INCOME : Direction.EXPENSE;
            }
        }
        close(pending, closing, result);
        return result;
    }

    private static @Nullable Pending close(@Nullable Pending pending, LocalDate closing, List<StatementLine> result) {
        if (pending == null || pending.cents == null || pending.cents == 0) {
            return null;
        }
        LocalDate day;
        try {
            day = LocalDate.of(closing.getYear(), pending.month, pending.dayOfMonth);
        } catch (DateTimeException e) {
            return null;
        }
        if (day.isAfter(closing.plusDays(YEAR_TOLERANCE_DAYS))) {
            day = day.minusYears(1);
        }
        String label = pending.label.toString().strip();
        result.add(new StatementLine(day, label.isEmpty() ? "Opération" : label, Math.abs(pending.cents),
                pending.direction, null));
        return null;
    }

    private static void append(Pending pending, List<Word> words) {
        for (Word word : words) {
            if (!pending.label.isEmpty()) {
                pending.label.append(' ');
            }
            pending.label.append(word.text());
        }
    }

    /**
     * "1 234,56" read as two words: the first has 1 to 3 digits and stands about one character away, where
     * a label ending with a number ("CARREFOUR 102") stands a column away from its amount.
     */
    private static boolean splitThousands(Word before, Word amount) {
        if (!THOUSANDS.matcher(before.text()).matches()) {
            return false;
        }
        double charWidth = (amount.right() - amount.left()) / amount.text().length();
        return amount.left() - before.right() <= 1.5 * charWidth;
    }

    /** Index of the last word that is an amount, -1 when the row has none. */
    private static int amountIndex(List<Word> words) {
        for (int i = words.size() - 1; i >= 0; i--) {
            if (AMOUNT.matcher(words.get(i).text()).matches()) {
                return i;
            }
        }
        return -1;
    }

    private static @Nullable Word header(List<Word> words, String name) {
        return words.stream().filter(w -> ascii(w.text()).equals(name)).findFirst().orElse(null);
    }

    /** The latest full date printed on the statement, which is its closing date; today when none is printed. */
    private static LocalDate closingDate(List<TextLine> lines, LocalDate today) {
        @Nullable LocalDate latest = null;
        for (TextLine line : lines) {
            Matcher matcher = FULL_DATE.matcher(line.text());
            while (matcher.find()) {
                try {
                    LocalDate date = LocalDate.of(Integer.parseInt(matcher.group(3)),
                            Integer.parseInt(matcher.group(2)), Integer.parseInt(matcher.group(1)));
                    if (latest == null || date.isAfter(latest)) {
                        latest = date;
                    }
                } catch (DateTimeException e) {
                    // not a date
                }
            }
        }
        return latest == null ? today : latest;
    }

    /** Undoes the usual OCR confusions in a word that should hold digits: O for 0, l or I for 1. */
    private static String digits(String word) {
        return word.matches("[0-9OoIl./]+") ? word.replaceAll("[Oo]", "0").replaceAll("[Il]", "1") : word;
    }

    private static String ascii(String text) {
        return Normalizer.normalize(text.toUpperCase(Locale.FRENCH), Normalizer.Form.NFD).replaceAll("\\p{M}", "")
                .replaceAll("[^A-Z0-9]", "");
    }
}
