// Suggests the budget category of a statement line: from the family's own history, then from known merchants.
package io.github.alexbosch3000.familyhub.accounting.internal;

import io.github.alexbosch3000.familyhub.accounting.Category;
import io.github.alexbosch3000.familyhub.accounting.Direction;
import io.github.alexbosch3000.familyhub.accounting.Transaction;
import io.github.alexbosch3000.familyhub.accounting.TransactionStatus;
import java.text.Normalizer;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;

/**
 * The family's approved transactions win: the category they most often gave a merchant is suggested
 * again. Otherwise a table of merchants common in France gives a default, used only when the family
 * still has that category with the line's direction. A line matching nothing is left for the family.
 */
public final class Categorizer {

    /** Merchant keywords and the category code they suggest, for expenses unless listed as income. */
    private static final Map<String, List<String>> EXPENSE_KEYWORDS = Map.ofEntries(
            Map.entry("courses", List.of("CARREFOUR", "LECLERC", "AUCHAN", "INTERMARCHE", "LIDL", "ALDI", "MONOPRIX",
                    "FRANPRIX", "CASINO", "SUPER U", "HYPER U", "SYSTEME U", "NETTO", "GRAND FRAIS", "PICARD",
                    "BIOCOOP")),
            Map.entry("energie", List.of("EDF", "ENGIE", "TOTALENERGIES", "TOTAL ENERGIES")),
            Map.entry("telecom", List.of("ORANGE", "SFR", "BOUYGUES", "FREE", "SOSH", "RED BY SFR")),
            Map.entry("transport", List.of("SNCF", "ESSO", "SHELL", "BP", "AUTOROUTE", "APRR", "PEAGE", "VINCI",
                    "TOTAL ACCESS", "RATP", "NAVIGO")),
            Map.entry("sante", List.of("PHARMACIE", "DOCTOLIB", "MUTUELLE", "LABORATOIRE")),
            Map.entry("impots", List.of("DGFIP", "IMPOT", "TRESOR PUBLIC")),
            Map.entry("maison", List.of("LEROY MERLIN", "CASTORAMA", "BRICOMARCHE", "BRICO DEPOT", "JARDILAND",
                    "TRUFFAUT", "IKEA", "BOULANGER", "DARTY")),
            Map.entry("sport", List.of("DECATHLON", "INTERSPORT", "GO SPORT")),
            Map.entry("loisirs", List.of("NETFLIX", "SPOTIFY", "DISNEY", "CINEMA", "FNAC", "DEEZER", "CANAL")),
            Map.entry("vetements", List.of("KIABI", "ZARA", "H&M", "VERTBAUDET", "CELIO", "JULES", "OKAIDI")),
            Map.entry("assurances", List.of("ASSURANCE", "MAIF", "MACIF", "MAAF", "AXA", "GROUPAMA", "PACIFICA",
                    "MATMUT", "ALLIANZ")),
            Map.entry("logement", List.of("LOYER", "PRET IMMO", "ECHEANCE PRET", "SYNDIC")),
            Map.entry("eau", List.of("VEOLIA", "SAUR", "EAU DE")));
    private static final Map<String, List<String>> INCOME_KEYWORDS = Map.of(
            "allocations", List.of("CAF", "ALLOCATIONS FAMILIALES", "CPAM"),
            "salaires", List.of("SALAIRE", "PAIE"));

    private final Map<String, Category> categories;
    private final Map<String, String> history;

    /**
     * @param categories the family's current categories
     * @param history    approved transactions to learn from, typically those of the last 18 months
     */
    public Categorizer(List<Category> categories, List<Transaction> history) {
        this.categories = categories.stream().collect(Collectors.toMap(Category::code, Function.identity()));
        this.history = learn(history);
    }

    public @Nullable String categorize(StatementLine line) {
        String merchant = LabelKeys.merchant(line.label());
        String learned = history.get(line.direction() + "|" + merchant);
        if (learned != null && hasDirection(learned, line.direction())) {
            return learned;
        }
        String label = " " + ascii(line.label()) + " ";
        Map<String, List<String>> keywords = line.direction() == Direction.INCOME ? INCOME_KEYWORDS
                : EXPENSE_KEYWORDS;
        return keywords.entrySet().stream()
                .filter(e -> hasDirection(e.getKey(), line.direction()))
                .filter(e -> e.getValue().stream().anyMatch(k -> word(k).matcher(label).find()))
                .map(Map.Entry::getKey).sorted().findFirst().orElse(null);
    }

    private boolean hasDirection(String code, Direction direction) {
        Category category = categories.get(code);
        return category != null && category.direction() == direction;
    }

    /** For each direction and merchant, the category the family chose most often. */
    private static Map<String, String> learn(List<Transaction> history) {
        Map<String, Map<String, Long>> counts = new HashMap<>();
        for (Transaction t : history) {
            if (t.status() != TransactionStatus.APPROVED) {
                continue;
            }
            String merchant = LabelKeys.merchant(t.label());
            if (merchant.isEmpty()) {
                continue;
            }
            counts.computeIfAbsent(t.direction() + "|" + merchant, k -> new HashMap<>())
                    .merge(t.categoryCode(), 1L, Long::sum);
        }
        Map<String, String> best = new HashMap<>();
        counts.forEach((key, byCategory) -> best.put(key, byCategory.entrySet().stream()
                .max(Map.Entry.<String, Long>comparingByValue().thenComparing(Map.Entry.comparingByKey(
                        Comparator.reverseOrder())))
                .orElseThrow().getKey()));
        return best;
    }

    private static Pattern word(String keyword) {
        return Pattern.compile("[^A-Z0-9&]" + Pattern.quote(keyword) + "[^A-Z0-9&]");
    }

    private static String ascii(String text) {
        return Normalizer.normalize(text.toUpperCase(Locale.FRENCH), Normalizer.Form.NFD).replaceAll("\\p{M}", "")
                .replaceAll("[^A-Z0-9& ]", " ").replaceAll("\\s+", " ");
    }
}
