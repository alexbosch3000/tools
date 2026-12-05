// Personal data replaced by markers before sending, restored after; a lost or invented marker is detected.
package io.github.alexbosch3000.voicenotes.assistant;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class RedactorTest {

    @Test
    void emailsIbansCardsAndPhonesAreReplacedByNumberedMarkers() {
        Redactor.Redacted redacted = Redactor.redact("""
                Écrire à jean.dupont@example.fr ou appeler le 06 12 34 56 78, puis le +33 1 23 45 67 89.
                Rappeler le 06 12 34 56 78. Virement sur FR76 3000 6000 0112 3456 7890 189,
                carte 4970 1012 3456 7899.""");

        assertThat(redacted.text()).isEqualTo("""
                Écrire à [EMAIL_1] ou appeler le [TEL_1], puis le [TEL_2].
                Rappeler le [TEL_1]. Virement sur [IBAN_1],
                carte [CARTE_1].""");
        assertThat(redacted.values()).containsEntry("[TEL_1]", "06 12 34 56 78")
                .containsEntry("[TEL_2]", "+33 1 23 45 67 89")
                .containsEntry("[IBAN_1]", "FR76 3000 6000 0112 3456 7890 189")
                .containsEntry("[CARTE_1]", "4970 1012 3456 7899")
                .containsEntry("[EMAIL_1]", "jean.dupont@example.fr");
    }

    @Test
    void ordinaryNumbersAreKept() {
        assertThat(Redactor.redact("Acheter 12 œufs et 2 kg de farine le 3 novembre 2026").values()).isEmpty();
    }

    @Test
    void restoringRequiresEveryMarker_unlessOnlySomeAreExpected() {
        Redactor.Redacted redacted = Redactor.redact("Appeler le 06 12 34 56 78 et écrire à a@b.fr");

        assertThat(redacted.restoreAll("Appeler le [TEL_1] puis écrire à [EMAIL_1].")).contains(
                "Appeler le 06 12 34 56 78 puis écrire à a@b.fr.");
        assertThat(redacted.restoreAll("Appeler puis écrire à [EMAIL_1].")).as("a marker lost").isEmpty();
        assertThat(redacted.restoreAll("Appeler [TEL_1] ou [TEL_2], écrire à [EMAIL_1]")).as("a marker invented")
                .isEmpty();
        assertThat(redacted.restoreSome("Rappeler [TEL_1]")).contains("Rappeler 06 12 34 56 78");
        assertThat(redacted.restoreSome("Rappeler [TEL_3]")).isEmpty();
    }

    @Test
    void withoutRedactionTheTextIsUnchanged() {
        Redactor.Redacted none = Redactor.none("Appeler le 06 12 34 56 78");

        assertThat(none.text()).isEqualTo("Appeler le 06 12 34 56 78");
        assertThat(none.restoreAll("Appeler vite le 06 12 34 56 78")).contains("Appeler vite le 06 12 34 56 78");
    }
}
