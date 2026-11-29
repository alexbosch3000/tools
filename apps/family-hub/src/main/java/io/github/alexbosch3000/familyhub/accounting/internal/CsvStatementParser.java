// Reads the operations of a CSV bank export: Crédit Agricole's layout and the usual variants of French banks.
package io.github.alexbosch3000.familyhub.accounting.internal;

import io.github.alexbosch3000.familyhub.accounting.Direction;
import java.text.Normalizer;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.jspecify.annotations.Nullable;

/**
 * The export starts with a preamble (account holder, balance) before a header row such as
 * {@code Date;Libellé;Débit euros;Crédit euros;}. Labels are quoted and may span several lines. Amounts
 * are written the French way ("1 234,56"), either in a debit and a credit column or in one signed
 * amount column. Rows without a valid date and amount (balances, totals) are skipped.
 */
public final class CsvStatementParser {

    private static final List<DateTimeFormatter> DATES = List.of(DateTimeFormatter.ofPattern("dd/MM/uuuu"),
            DateTimeFormatter.ofPattern("dd/MM/uu"), DateTimeFormatter.ISO_LOCAL_DATE,
            DateTimeFormatter.ofPattern("dd-MM-uuuu"), DateTimeFormatter.ofPattern("dd.MM.uuuu"));

    private CsvStatementParser() {
    }

    /** Positions of the useful columns in the header row; -1 when absent. */
    private record Columns(int date, int label, int debit, int credit, int amount) {

        boolean usable() {
            return date >= 0 && label >= 0 && (amount >= 0 || debit >= 0 || credit >= 0);
        }
    }

    public static List<StatementLine> parse(byte[] bytes) {
        String text = Amounts.decode(bytes);
        List<List<String>> rows = rows(text, separator(text));
        List<StatementLine> lines = new ArrayList<>();
        @Nullable Columns columns = null;
        for (List<String> row : rows) {
            if (columns == null) {
                Columns header = header(row);
                if (header.usable()) {
                    columns = header;
                }
                continue;
            }
            StatementLine line = line(row, columns);
            if (line != null) {
                lines.add(line);
            }
        }
        return lines;
    }

    private static @Nullable StatementLine line(List<String> row, Columns columns) {
        LocalDate day = date(cell(row, columns.date()));
        if (day == null) {
            return null;
        }
        Long debit = Amounts.cents(cell(row, columns.debit()));
        Long credit = Amounts.cents(cell(row, columns.credit()));
        Long amount = Amounts.cents(cell(row, columns.amount()));
        long cents;
        Direction direction;
        if (debit != null && debit != 0) {
            cents = Math.abs(debit);
            direction = Direction.EXPENSE;
        } else if (credit != null && credit != 0) {
            cents = Math.abs(credit);
            direction = Direction.INCOME;
        } else if (amount != null && amount != 0) {
            cents = Math.abs(amount);
            direction = amount < 0 ? Direction.EXPENSE : Direction.INCOME;
        } else {
            return null;
        }
        String label = cell(row, columns.label());
        return new StatementLine(day, label.isBlank() ? "Opération" : label, cents, direction, null);
    }

    /** The header row names a date column and either debit and credit columns or an amount column. */
    private static Columns header(List<String> row) {
        int date = -1;
        int valueDate = -1;
        int label = -1;
        int debit = -1;
        int credit = -1;
        int amount = -1;
        for (int i = 0; i < row.size(); i++) {
            String name = normalized(row.get(i));
            if (name.startsWith("date")) {
                if (name.contains("valeur")) {
                    valueDate = valueDate < 0 ? i : valueDate;
                } else if (date < 0) {
                    date = i;
                }
            } else if (label < 0 && name.matches(".*(libell|description|intitul|detail|operation).*")) {
                label = i;
            } else if (debit < 0 && name.startsWith("debit")) {
                debit = i;
            } else if (credit < 0 && name.startsWith("credit")) {
                credit = i;
            } else if (amount < 0 && name.startsWith("montant")) {
                amount = i;
            }
        }
        return new Columns(date >= 0 ? date : valueDate, label, debit, credit, amount);
    }

    private static @Nullable LocalDate date(String text) {
        String value = text.strip();
        for (DateTimeFormatter format : DATES) {
            try {
                return LocalDate.parse(value, format);
            } catch (DateTimeParseException e) {
                // try the next format
            }
        }
        return null;
    }

    /** The most frequent of ";", "," and tab outside quotes in the first lines; ";" on a tie. */
    private static char separator(String text) {
        String start = text.length() > 4000 ? text.substring(0, 4000) : text;
        int semicolons = 0;
        int commas = 0;
        int tabs = 0;
        boolean quoted = false;
        for (char c : start.toCharArray()) {
            if (c == '"') {
                quoted = !quoted;
            } else if (!quoted) {
                semicolons += c == ';' ? 1 : 0;
                commas += c == ',' ? 1 : 0;
                tabs += c == '\t' ? 1 : 0;
            }
        }
        if (tabs > semicolons && tabs > commas) {
            return '\t';
        }
        return commas > semicolons ? ',' : ';';
    }

    /** RFC 4180 rows: quoted cells may contain separators, doubled quotes and line breaks. */
    private static List<List<String>> rows(String text, char separator) {
        List<List<String>> rows = new ArrayList<>();
        List<String> row = new ArrayList<>();
        StringBuilder cell = new StringBuilder();
        boolean quoted = false;
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (quoted) {
                if (c == '"' && i + 1 < text.length() && text.charAt(i + 1) == '"') {
                    cell.append('"');
                    i++;
                } else if (c == '"') {
                    quoted = false;
                } else {
                    cell.append(c);
                }
            } else if (c == '"') {
                quoted = true;
            } else if (c == separator) {
                row.add(cell.toString());
                cell.setLength(0);
            } else if (c == '\n' || c == '\r') {
                if (c == '\r' && i + 1 < text.length() && text.charAt(i + 1) == '\n') {
                    i++;
                }
                row.add(cell.toString());
                cell.setLength(0);
                rows.add(row);
                row = new ArrayList<>();
            } else {
                cell.append(c);
            }
        }
        row.add(cell.toString());
        rows.add(row);
        return rows;
    }

    private static String cell(List<String> row, int index) {
        return index >= 0 && index < row.size() ? row.get(index).strip() : "";
    }

    private static String normalized(String header) {
        return Normalizer.normalize(header.strip().toLowerCase(Locale.FRENCH), Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "");
    }
}
