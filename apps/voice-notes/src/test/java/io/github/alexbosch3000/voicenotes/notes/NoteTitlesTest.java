// Local titles: first sentence of the text, capitalised, cut at a whole word.
package io.github.alexbosch3000.voicenotes.notes;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class NoteTitlesTest {

    @Test
    void keepsTheFirstSentence() {
        assertThat(NoteTitles.fromText("acheter du pain. Et du lait aussi")).isEqualTo("Acheter du pain");
        assertThat(NoteTitles.fromText("Rappeler le garage\npour la révision")).isEqualTo("Rappeler le garage");
    }

    @Test
    void cutsALongSentenceAtAWord() {
        String title = NoteTitles.fromText("il faudrait penser à repeindre la clôture du fond du jardin avant "
                + "les premières gelées de l'hiver");
        assertThat(title).isEqualTo("Il faudrait penser à repeindre la clôture du fond du jardin…");
        assertThat(title.length()).isLessThanOrEqualTo(NoteTitles.MAX_LENGTH + 1);
    }

    @Test
    void givesNothingForAnEmptyText() {
        assertThat(NoteTitles.fromText("  ")).isNull();
        assertThat(NoteTitles.fromText(null)).isNull();
    }
}
