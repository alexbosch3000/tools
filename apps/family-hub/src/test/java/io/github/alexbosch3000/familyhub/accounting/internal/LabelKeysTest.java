// Reduction of bank labels to the merchant they name.
package io.github.alexbosch3000.familyhub.accounting.internal;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class LabelKeysTest {

    @Test
    void removesPaymentMethodsCardNumbersDatesAndReferences() {
        assertThat(LabelKeys.merchant("PAIEMENT PAR CARTE X1234 CARREFOUR MARKET 02/11")).isEqualTo("CARREFOUR MARKET");
        assertThat(LabelKeys.merchant("CB CARREFOUR MARKET 15/11")).isEqualTo("CARREFOUR MARKET");
        assertThat(LabelKeys.merchant("PRLV SEPA EDF CLIENTS PARTICULIERS ECH/051126"))
                .isEqualTo("EDF CLIENTS PARTICULIERS");
        assertThat(LabelKeys.merchant("VIR SEPA SALAIRE ACME")).isEqualTo("SALAIRE ACME");
        assertThat(LabelKeys.merchant("Retrait DAB 12/11 Paris")).isEqualTo("PARIS");
        assertThat(LabelKeys.merchant("CB Décathlon & Co")).isEqualTo("DECATHLON & CO");
    }
}
