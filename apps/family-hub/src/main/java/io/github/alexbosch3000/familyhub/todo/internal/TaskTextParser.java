// Reads tasks from the lines of a to-do list: title, due date and priority, written the way families write them.
package io.github.alexbosch3000.familyhub.todo.internal;

import io.github.alexbosch3000.familyhub.todo.Priority;
import io.github.alexbosch3000.familyhub.todo.ProposedTask;
import java.time.DateTimeException;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;

/**
 * Accepted forms: "- Appeler le dentiste avant le 12/11", "Payer la cantine !", "URGENT : rappeler l'école",
 * "demain : sortir les poubelles", "Réserver le train lundi", "05/01 renouveler l'assurance". Lines ticked
 * as done ("[x] …", "☑ …", "✓ …") are left out. A due date has the time the interface uses by default.
 */
public final class TaskTextParser {

    public static final LocalTime DUE_TIME = LocalTime.of(18, 0);
    private static final int MAX_TITLE = 200;
    private static final Pattern DONE = Pattern.compile("^\\s*(?:[-*•·>]\\s*)?(?:\\[[xX✓✔]\\]|[☑✓✔✗☒])");
    private static final Pattern BULLET = Pattern.compile("^(?:[-*•·□☐>]+\\s*|\\[\\s?\\]\\s*|\\d+[.)]\\s+)+");
    private static final Pattern URGENT = Pattern.compile("(?iu)(^\\s*!+\\s*|\\s*!+\\s*$|\\burgent\\b\\s*[:-]?)");
    private static final String INTRO = "(?:(?:avant|pour|d'ici|d’ici)\\s+(?:le\\s+)?|le\\s+)?";
    private static final String AROUND = "\\s*[-:,]?\\s*";
    private static final Pattern NUMERIC = Pattern.compile("(?iu)" + AROUND + INTRO
            + "\\b(\\d{1,2})[/.](\\d{1,2})(?:[/.](\\d{4}|\\d{2}))?\\b" + AROUND);
    private static final Pattern RELATIVE = Pattern.compile("(?iu)" + AROUND + INTRO
            + "\\b(aujourd['’]hui|demain|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\\b" + AROUND);
    private static final Map<String, DayOfWeek> WEEKDAYS = Map.of("lundi", DayOfWeek.MONDAY, "mardi",
            DayOfWeek.TUESDAY, "mercredi", DayOfWeek.WEDNESDAY, "jeudi", DayOfWeek.THURSDAY, "vendredi",
            DayOfWeek.FRIDAY, "samedi", DayOfWeek.SATURDAY, "dimanche", DayOfWeek.SUNDAY);

    private TaskTextParser() {
    }

    public static List<ProposedTask> parse(List<String> lines, LocalDate today) {
        List<ProposedTask> tasks = new ArrayList<>();
        for (String raw : lines) {
            String text = raw.strip();
            if (DONE.matcher(text).find()) {
                continue;
            }
            String line = BULLET.matcher(text).replaceFirst("");
            if (letters(line) < 2) {
                continue;
            }
            Priority priority = Priority.NORMAL;
            Matcher urgent = URGENT.matcher(line);
            if (urgent.find()) {
                priority = Priority.HIGH;
                line = URGENT.matcher(line).replaceAll(" ");
            }
            @Nullable LocalDate due = null;
            Matcher numeric = NUMERIC.matcher(line);
            if (numeric.find()) {
                due = numericDate(numeric, today);
                if (due != null) {
                    line = remove(line, numeric);
                }
            }
            if (due == null) {
                Matcher relative = RELATIVE.matcher(line);
                if (relative.find()) {
                    due = relativeDate(relative.group(1), today);
                    line = remove(line, relative);
                }
            }
            String title = title(line);
            if (letters(title) < 2) {
                continue;
            }
            tasks.add(new ProposedTask(text, title, due == null ? null : LocalDateTime.of(due, DUE_TIME), priority));
        }
        return tasks;
    }

    /** dd/MM or dd/MM/yyyy; without a year, the next such date on or after today. Null when not a date. */
    private static @Nullable LocalDate numericDate(Matcher matcher, LocalDate today) {
        try {
            int day = Integer.parseInt(matcher.group(1));
            int month = Integer.parseInt(matcher.group(2));
            String year = matcher.group(3);
            if (year != null) {
                int full = Integer.parseInt(year);
                return LocalDate.of(full < 100 ? 2000 + full : full, month, day);
            }
            LocalDate date = LocalDate.of(today.getYear(), month, day);
            return date.isBefore(today) ? date.plusYears(1) : date;
        } catch (DateTimeException e) {
            return null;
        }
    }

    /** Today, tomorrow, or the next such weekday after today. */
    private static LocalDate relativeDate(String word, LocalDate today) {
        String lower = word.toLowerCase(Locale.FRENCH);
        if (lower.startsWith("aujourd")) {
            return today;
        }
        if (lower.equals("demain")) {
            return today.plusDays(1);
        }
        return today.with(TemporalAdjusters.next(WEEKDAYS.get(lower)));
    }

    private static String remove(String line, Matcher matcher) {
        return line.substring(0, matcher.start()) + " " + line.substring(matcher.end());
    }

    private static String title(String line) {
        String title = line.replaceAll("\\s+", " ").replaceAll("^[\\s:,;-]+|[\\s:,;-]+$", "").strip();
        if (title.length() > MAX_TITLE) {
            title = title.substring(0, MAX_TITLE).strip();
        }
        return title.isEmpty() ? title : title.substring(0, 1).toUpperCase(Locale.FRENCH) + title.substring(1);
    }

    private static int letters(String text) {
        return (int) text.codePoints().filter(Character::isLetter).count();
    }
}
