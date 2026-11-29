// Reads the operations of an OFX bank export (OFX 1.x SGML or OFX 2 XML), as French banks provide it.
package io.github.alexbosch3000.familyhub.accounting.internal;

import io.github.alexbosch3000.familyhub.accounting.Direction;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;

/**
 * OFX 1.x leaves tags unclosed ({@code <TRNAMT>-45.20} then a new line), so each value runs to the
 * next tag or line end. The header says the charset ({@code CHARSET:1252}); Windows-1252 is also used
 * when the bytes are not valid UTF-8.
 */
public final class OfxParser {

    private static final Pattern TRANSACTION = Pattern.compile(
            "<STMTTRN>(.*?)(?=</STMTTRN>|<STMTTRN>|</BANKTRANLIST>|$)", Pattern.DOTALL | Pattern.CASE_INSENSITIVE);
    private static final Pattern FIELD = Pattern.compile("<(DTPOSTED|TRNAMT|FITID|NAME|MEMO)>([^<\\r\\n]*)",
            Pattern.CASE_INSENSITIVE);
    private static final DateTimeFormatter DAY = DateTimeFormatter.BASIC_ISO_DATE;

    private OfxParser() {
    }

    /** Whether the content looks like OFX. */
    public static boolean isOfx(String start) {
        String upper = start.toUpperCase(Locale.ROOT);
        return upper.contains("OFXHEADER") || upper.contains("<OFX>");
    }

    public static List<StatementLine> parse(byte[] bytes) {
        String text = new String(bytes, Amounts.WINDOWS_1252);
        if (!text.toUpperCase(Locale.ROOT).contains("CHARSET:1252")) {
            text = Amounts.decode(bytes);
        }
        List<StatementLine> lines = new ArrayList<>();
        Matcher transaction = TRANSACTION.matcher(text);
        while (transaction.find()) {
            Map<String, String> fields = new HashMap<>();
            Matcher field = FIELD.matcher(transaction.group(1));
            while (field.find()) {
                fields.putIfAbsent(field.group(1).toUpperCase(Locale.ROOT), entities(field.group(2).strip()));
            }
            StatementLine line = line(fields);
            if (line != null) {
                lines.add(line);
            }
        }
        return lines;
    }

    private static @Nullable StatementLine line(Map<String, String> fields) {
        String posted = fields.getOrDefault("DTPOSTED", "");
        @Nullable Long cents = Amounts.cents(fields.getOrDefault("TRNAMT", ""));
        if (posted.length() < 8 || cents == null) {
            return null;
        }
        LocalDate day;
        try {
            day = LocalDate.parse(posted.substring(0, 8), DAY);
        } catch (DateTimeParseException e) {
            return null;
        }
        String name = fields.getOrDefault("NAME", "");
        String memo = fields.getOrDefault("MEMO", "");
        String label = memo.isEmpty() || name.contains(memo) ? name : name.isEmpty() ? memo : name + " " + memo;
        String fitId = fields.get("FITID");
        return new StatementLine(day, label.isBlank() ? "Opération" : label, Math.abs(cents),
                cents < 0 ? Direction.EXPENSE : Direction.INCOME, fitId == null || fitId.isEmpty() ? null : fitId);
    }

    private static String entities(String value) {
        Matcher numeric = Pattern.compile("&#(\\d+);").matcher(value);
        StringBuilder decoded = new StringBuilder();
        while (numeric.find()) {
            numeric.appendReplacement(decoded, Matcher.quoteReplacement(
                    Character.toString(Integer.parseInt(numeric.group(1)))));
        }
        numeric.appendTail(decoded);
        return decoded.toString().replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", "\"")
                .replace("&apos;", "'").replace("&amp;", "&");
    }
}
