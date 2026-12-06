// Replaces personal data with markers such as [TEL_1] before a note goes to the AI, and restores them after.
package io.github.alexbosch3000.voicenotes.assistant;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Redacts e-mail addresses, IBANs, card numbers and French phone numbers, in that order so that the
 * digits of an IBAN are not taken for a card or a phone number. The same value gets the same marker.
 * The AI only sees the markers; the values never leave the server.
 */
final class Redactor {

    private record Kind(String label, Pattern pattern) {
    }

    private static final List<Kind> KINDS = List.of(
            new Kind("EMAIL", Pattern.compile("[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}")),
            new Kind("IBAN", Pattern.compile("\\b[A-Z]{2}\\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,3})?\\b")),
            new Kind("CARTE", Pattern.compile("(?<![\\d])(?:\\d[ -]?){12,18}\\d(?![\\d])")),
            new Kind("TEL", Pattern.compile("(?<![\\d+])(?:\\+33 ?|0033 ?|0)[1-9](?:[ .-]?\\d{2}){4}(?![\\d])")));
    private static final Pattern MARKER = Pattern.compile("\\[(?:EMAIL|IBAN|CARTE|TEL)_\\d+]");

    private Redactor() {
    }

    /**
     * A redacted text and the values behind its markers.
     *
     * @param values marker to original value, in order of appearance
     */
    record Redacted(String text, Map<String, String> values) {

        /** The answer with every marker restored, or empty when one is missing or unknown. */
        Optional<String> restoreAll(String answer) {
            return values.keySet().stream().allMatch(answer::contains) ? restoreSome(answer) : Optional.empty();
        }

        /** The answer with its markers restored, or empty when it contains a marker that was never given. */
        Optional<String> restoreSome(String answer) {
            Matcher matcher = MARKER.matcher(answer);
            StringBuilder restored = new StringBuilder();
            while (matcher.find()) {
                String value = values.get(matcher.group());
                if (value == null) {
                    return Optional.empty();
                }
                matcher.appendReplacement(restored, Matcher.quoteReplacement(value));
            }
            matcher.appendTail(restored);
            return Optional.of(restored.toString());
        }
    }

    static Redacted redact(String text) {
        Map<String, String> values = new LinkedHashMap<>();
        String result = text;
        for (Kind kind : KINDS) {
            Map<String, String> markers = new LinkedHashMap<>();
            Matcher matcher = kind.pattern().matcher(result);
            StringBuilder redacted = new StringBuilder();
            while (matcher.find()) {
                String value = matcher.group();
                String marker = markers.computeIfAbsent(value,
                        v -> "[" + kind.label() + "_" + (markers.size() + 1) + "]");
                values.putIfAbsent(marker, value);
                matcher.appendReplacement(redacted, Matcher.quoteReplacement(marker));
            }
            matcher.appendTail(redacted);
            result = redacted.toString();
        }
        return new Redacted(result, values);
    }

    /** No redaction (AI_REDACT=false): the text as it is. */
    static Redacted none(String text) {
        return new Redacted(text, Map.of());
    }
}
