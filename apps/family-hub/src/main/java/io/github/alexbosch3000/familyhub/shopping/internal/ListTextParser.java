// Reads quantities, units and items from the lines of a shopping list written the way families write them.
package io.github.alexbosch3000.familyhub.shopping.internal;

import io.github.alexbosch3000.familyhub.catalog.Aisle;
import io.github.alexbosch3000.familyhub.catalog.CatalogService.ItemData;
import io.github.alexbosch3000.familyhub.catalog.Item;
import io.github.alexbosch3000.familyhub.catalog.ItemKind;
import io.github.alexbosch3000.familyhub.catalog.StoreType;
import io.github.alexbosch3000.familyhub.catalog.Unit;
import io.github.alexbosch3000.familyhub.shopping.ProposedLine;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;

/**
 * Accepted forms: "2 kg pommes", "6 oeufs", "lait", "- Beurre 250g", "Papier toilette x2", "1. Riz".
 * An item name is matched to the catalog ignoring case, accents and plurals, then by similarity, so
 * that "tomate" finds "Tomates"; a name matching nothing becomes a new item for the family to check.
 */
public final class ListTextParser {

    private static final int MAX_NAME = 80;
    private static final double SIMILAR = 0.75;
    private static final Pattern BULLET = Pattern.compile("^(?:[-*•·□☐>]+\\s*|\\d+[.)]\\s+)+");
    private static final String UNIT = "(kilogrammes?|kilos?|kg|grammes?|gr|g|ml|cl|litres?|l|paquets?|pqts?"
            + "|bo[iî]tes?|sachets?|packs?|bottes?|pinc[ée]es?|pi[èe]ces?|pcs?)";
    private static final Pattern LEADING = Pattern.compile(
            "^(\\d+(?:[.,]\\d+)?)\\s*(?:" + UNIT + "\\.?(?=\\s))?\\s+(?:(?:de|d')\\s*)?(.+)$",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    private static final Pattern TRAILING = Pattern.compile(
            "^(.+?)\\s*[:,]?\\s+(?:[x×*]\\s*)?(\\d+(?:[.,]\\d+)?)\\s*(?:" + UNIT + "\\.?)?$",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    private static final Pattern TIMES_AFTER = Pattern.compile("^(.+?)\\s+[x×*]\\s*(\\d+)$",
            Pattern.CASE_INSENSITIVE);
    private static final Map<String, Unit> UNITS = Map.ofEntries(
            Map.entry("g", Unit.G), Map.entry("gr", Unit.G), Map.entry("gramme", Unit.G),
            Map.entry("kg", Unit.KG), Map.entry("kilo", Unit.KG), Map.entry("kilogramme", Unit.KG),
            Map.entry("ml", Unit.ML), Map.entry("cl", Unit.CL), Map.entry("l", Unit.L), Map.entry("litre", Unit.L),
            Map.entry("paquet", Unit.PACK), Map.entry("pqt", Unit.PACK), Map.entry("boite", Unit.PACK),
            Map.entry("sachet", Unit.PACK), Map.entry("pack", Unit.PACK), Map.entry("botte", Unit.BUNCH),
            Map.entry("pincee", Unit.PINCH), Map.entry("piece", Unit.PIECE), Map.entry("pc", Unit.PIECE));

    private ListTextParser() {
    }

    public static List<ProposedLine> parse(List<String> lines, List<Item> catalog) {
        List<ProposedLine> result = new ArrayList<>();
        for (String raw : lines) {
            String line = BULLET.matcher(raw.strip()).replaceFirst("").strip();
            if (letters(line) < 2) {
                continue;
            }
            result.add(proposal(raw.strip(), line, catalog));
        }
        return result;
    }

    private static ProposedLine proposal(String text, String line, List<Item> catalog) {
        double quantity = 1;
        @Nullable Unit unit = null;
        String name = line;
        Matcher leading = LEADING.matcher(line);
        Matcher trailing = TRAILING.matcher(line);
        Matcher times = TIMES_AFTER.matcher(line);
        if (leading.matches() && letters(leading.group(3)) >= 2) {
            quantity = number(leading.group(1));
            unit = unit(leading.group(2));
            name = leading.group(3);
        } else if (times.matches()) {
            quantity = number(times.group(2));
            name = times.group(1);
        } else if (trailing.matches() && letters(trailing.group(1)) >= 2) {
            quantity = number(trailing.group(2));
            unit = unit(trailing.group(3));
            name = trailing.group(1);
        }
        name = name.strip().replaceAll("\\s+", " ");
        if (quantity <= 0) {
            quantity = 1;
        }
        Item item = match(name, catalog);
        if (item != null) {
            return new ProposedLine(text, item.id(), item.name(), quantity, unit == null ? item.unit() : unit, null);
        }
        String newName = capitalised(name);
        Unit newUnit = unit == null ? Unit.PIECE : unit;
        return new ProposedLine(text, null, newName, quantity, newUnit,
                new ItemData(newName, ItemKind.GOODS, StoreType.SUPERMARKET, Aisle.OTHER, newUnit, null));
    }

    /** The catalog item with the same key, else the most similar one above the threshold. */
    static @Nullable Item match(String name, List<Item> catalog) {
        String key = key(name);
        if (key.isEmpty()) {
            return null;
        }
        @Nullable Item best = null;
        double bestScore = SIMILAR;
        for (Item item : catalog) {
            String candidate = key(item.name());
            if (candidate.equals(key)) {
                return item;
            }
            double score = dice(key, candidate);
            if (score >= bestScore) {
                best = item;
                bestScore = score;
            }
        }
        return best;
    }

    /** Lower case, without accents, ligatures, punctuation, nor a final plural mark on words of 4 letters or more. */
    static String key(String name) {
        String folded = name.toLowerCase(Locale.FRENCH).replace("œ", "oe").replace("æ", "ae");
        folded = Normalizer.normalize(folded, Normalizer.Form.NFD).replaceAll("\\p{M}", "");
        List<String> words = new ArrayList<>();
        for (String word : folded.replaceAll("[^\\p{L}]+", " ").strip().split(" ")) {
            if (word.isEmpty()) {
                continue;
            }
            boolean plural = word.length() > 3 && (word.endsWith("s") || word.endsWith("x"));
            words.add(plural ? word.substring(0, word.length() - 1) : word);
        }
        return String.join(" ", words);
    }

    /** Sørensen–Dice coefficient over the letter pairs of two strings. */
    static double dice(String a, String b) {
        Set<String> left = bigrams(a);
        Set<String> right = bigrams(b);
        if (left.isEmpty() || right.isEmpty()) {
            return 0;
        }
        Set<String> common = new HashSet<>(left);
        common.retainAll(right);
        return 2.0 * common.size() / (left.size() + right.size());
    }

    private static Set<String> bigrams(String text) {
        Set<String> pairs = new HashSet<>();
        for (int i = 0; i + 1 < text.length(); i++) {
            pairs.add(text.substring(i, i + 2));
        }
        return pairs;
    }

    private static @Nullable Unit unit(@Nullable String word) {
        if (word == null) {
            return null;
        }
        String folded = Normalizer.normalize(word.toLowerCase(Locale.FRENCH), Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "");
        Unit unit = UNITS.get(folded);
        if (unit == null && folded.endsWith("s")) {
            unit = UNITS.get(folded.substring(0, folded.length() - 1));
        }
        return unit;
    }

    private static double number(String text) {
        return Double.parseDouble(text.replace(',', '.'));
    }

    private static int letters(String text) {
        return (int) text.codePoints().filter(Character::isLetter).count();
    }

    private static String capitalised(String name) {
        String trimmed = name.length() > MAX_NAME ? name.substring(0, MAX_NAME).strip() : name;
        return trimmed.isEmpty() ? trimmed
                : trimmed.substring(0, 1).toUpperCase(Locale.FRENCH) + trimmed.substring(1);
    }
}
