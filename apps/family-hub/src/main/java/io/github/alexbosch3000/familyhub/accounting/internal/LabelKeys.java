// Reduces a bank label to the merchant it names, so that operations at the same merchant share a key.
package io.github.alexbosch3000.familyhub.accounting.internal;

import java.text.Normalizer;
import java.util.Arrays;
import java.util.Locale;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * "PAIEMENT PAR CARTE X1234 CARREFOUR MARKET 02/11" and "CB CARREFOUR MARKET 15/11" both give
 * "CARREFOUR MARKET": the payment method, card number, dates and references are removed.
 */
public final class LabelKeys {

    private static final int WORDS = 3;
    private static final Pattern NOISE = Pattern.compile(String.join("|",
            "PAIEMENT PAR CARTE", "PAIEMENT CB", "FACTURE CARTE", "AVOIR CARTE", "CARTE X?\\d+", "\\bCB\\b",
            "PRLV SEPA", "PRELEVEMENT( SEPA)?", "\\bPRLV\\b", "VIR(EMENT)? (SEPA|INST(ANTANE)?)( RECU| EMIS)?",
            "VIREMENT( EN VOTRE FAVEUR| EMIS| RECU)?", "\\bVIR\\b", "RETRAIT (DAB|AU DISTRIBUTEUR)",
            "\\bDU\\b", "\\bLE\\b", "\\d{2}[/.]\\d{2}([/.]\\d{2,4})?", "\\bX\\d{4}\\b", "\\d{3,}"));

    private LabelKeys() {
    }

    public static String merchant(String label) {
        String upper = Normalizer.normalize(label.toUpperCase(Locale.FRENCH), Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "").replaceAll("[^A-Z0-9&/.' ]", " ");
        String cleaned = NOISE.matcher(upper).replaceAll(" ").replaceAll("[/.']", " ").strip();
        return Arrays.stream(cleaned.split("\\s+")).filter(w -> !w.isEmpty()).limit(WORDS)
                .collect(Collectors.joining(" "));
    }
}
