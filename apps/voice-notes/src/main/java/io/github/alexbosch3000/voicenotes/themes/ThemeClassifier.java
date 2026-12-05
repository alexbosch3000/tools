// Suggests the theme of a note locally and for free: from the notes already filed, then from theme keywords.
package io.github.alexbosch3000.voicenotes.themes;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * The owner's own filing wins: a word is a clue when at least {@value #MIN_SUPPORT} filed notes contain it
 * and at least {@value #MIN_PURITY_PERCENT}% of them are in the same theme; the theme with the most clues
 * in the note is suggested. Otherwise the theme whose name or keywords the note contains most often is
 * suggested. A tie, or nothing found, suggests nothing: the owner or the AI decides.
 *
 * <p>Words are compared without case, accents or a final plural s or x, and short or common French words
 * are ignored. Only active themes are suggested.
 */
public final class ThemeClassifier {

    static final int MIN_SUPPORT = 2;
    static final int MIN_PURITY_PERCENT = 80;

    private static final Set<String> STOP_WORDS = Set.of("les", "des", "une", "est", "pour", "par", "pas", "plus",
            "que", "qui", "quoi", "dans", "sur", "avec", "sans", "sous", "mais", "donc", "car", "aux", "ces",
            "cet", "cette", "son", "ses", "mon", "mes", "ton", "tes", "notre", "nos", "votre",
            "vos", "leur", "lui", "elle", "nous", "vous", "ils", "elles", "faire", "fait", "puis", "aussi", "tout",
            "tous", "toute", "bien", "tres", "peu", "chez", "entre", "comme", "quand", "alors", "encore", "deja",
            "penser", "faut", "etre", "avoir", "dire", "ensuite", "demain", "aujourd", "hui", "matin", "soir");

    /** Where a suggestion comes from. */
    public enum Source { HISTORY, RULE }

    public record Suggestion(long themeId, Source source) {
    }

    /** A note the owner filed, to learn from. */
    public record Example(String text, long themeId) {
    }

    private final Map<Long, List<List<String>>> phrases;
    private final Map<String, Long> clues;

    /**
     * @param themes  the themes, archived ones included (they are left out)
     * @param history notes the owner filed, typically the most recent ones
     */
    public ThemeClassifier(Collection<Theme> themes, Collection<Example> history) {
        List<Theme> active = themes.stream().filter(t -> !t.archived()).toList();
        this.phrases = active.stream().collect(Collectors.toMap(Theme::id, t -> {
            List<List<String>> list = new ArrayList<>();
            list.add(words(t.name()));
            t.keywords().forEach(k -> list.add(words(k)));
            return list.stream().filter(p -> !p.isEmpty()).distinct().toList();
        }));
        this.clues = learn(history.stream().filter(e -> phrases.containsKey(e.themeId())).toList());
    }

    public Optional<Suggestion> classify(String text) {
        List<String> words = words(text);
        Optional<Long> learned = best(new LinkedHashSet<>(words).stream().map(clues::get)
                .filter(Objects::nonNull).collect(Collectors.groupingBy(Function.identity(), Collectors.counting())));
        if (learned.isPresent()) {
            return learned.map(id -> new Suggestion(id, Source.HISTORY));
        }
        Map<Long, Long> matches = new HashMap<>();
        phrases.forEach((id, list) -> {
            long count = list.stream().filter(p -> contains(words, p)).count();
            if (count > 0) {
                matches.put(id, count);
            }
        });
        return best(matches).map(id -> new Suggestion(id, Source.RULE));
    }

    /** The theme with the highest score, when no other theme has the same. */
    private static Optional<Long> best(Map<Long, Long> scores) {
        List<Map.Entry<Long, Long>> sorted = scores.entrySet().stream()
                .sorted(Map.Entry.<Long, Long>comparingByValue(Comparator.reverseOrder())).toList();
        if (sorted.isEmpty() || sorted.size() > 1 && sorted.get(0).getValue().equals(sorted.get(1).getValue())) {
            return Optional.empty();
        }
        return Optional.of(sorted.getFirst().getKey());
    }

    /** For each clue word, the theme most of the filed notes containing it belong to. */
    private static Map<String, Long> learn(List<Example> history) {
        Map<String, Map<Long, Integer>> counts = new HashMap<>();
        for (Example example : history) {
            for (String word : new LinkedHashSet<>(words(example.text()))) {
                counts.computeIfAbsent(word, w -> new HashMap<>()).merge(example.themeId(), 1, Integer::sum);
            }
        }
        Map<String, Long> clues = new HashMap<>();
        counts.forEach((word, byTheme) -> {
            int total = byTheme.values().stream().mapToInt(Integer::intValue).sum();
            byTheme.forEach((themeId, count) -> {
                if (total >= MIN_SUPPORT && count * 100 >= total * MIN_PURITY_PERCENT) {
                    clues.put(word, themeId);
                }
            });
        });
        return clues;
    }

    private static boolean contains(List<String> words, List<String> phrase) {
        return Collections.indexOfSubList(words, phrase) >= 0;
    }

    /** Significant words of a text, in order: lower case, without accents nor final plural s or x. */
    static List<String> words(String text) {
        String folded = Normalizer.normalize(text.toLowerCase(Locale.FRENCH), Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "").replace("œ", "oe").replace("æ", "ae");
        return Arrays.stream(folded.split("[^a-z0-9]+"))
                .filter(w -> w.length() >= 3 && !STOP_WORDS.contains(w))
                .map(w -> w.length() > 3 && (w.endsWith("s") || w.endsWith("x")) ? w.substring(0, w.length() - 1) : w)
                .toList();
    }
}
