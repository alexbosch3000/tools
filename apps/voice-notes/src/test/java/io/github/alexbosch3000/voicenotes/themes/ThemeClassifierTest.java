// Local theme suggestion: the owner's filing first, then names and keywords, nothing when in doubt.
package io.github.alexbosch3000.voicenotes.themes;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alexbosch3000.voicenotes.themes.ThemeClassifier.Example;
import io.github.alexbosch3000.voicenotes.themes.ThemeClassifier.Source;
import io.github.alexbosch3000.voicenotes.themes.ThemeClassifier.Suggestion;
import java.util.List;
import org.junit.jupiter.api.Test;

class ThemeClassifierTest {

    private static final Theme COURSES = theme(1, "Courses", false, "lait", "pomme de terre");
    private static final Theme JARDIN = theme(2, "Jardin", false, "potager", "tondre");
    private static final Theme IDEES = theme(3, "Idées", false);
    private static final Theme ANCIEN = theme(4, "Ancien", true, "potager");
    private static final List<Theme> THEMES = List.of(COURSES, JARDIN, IDEES, ANCIEN);

    private static Theme theme(long id, String name, boolean archived, String... keywords) {
        return new Theme(id, name, "", List.of(keywords), "#000000", (int) id, archived, 0);
    }

    @Test
    void namesAndKeywordsMatchWithoutCaseAccentsOrPlural() {
        ThemeClassifier classifier = new ThemeClassifier(THEMES, List.of());

        assertThat(classifier.classify("Acheter du LAIT et des Pommes de terre"))
                .contains(new Suggestion(1, Source.RULE));
        assertThat(classifier.classify("Une idée : ranger le garage")).contains(new Suggestion(3, Source.RULE));
        assertThat(classifier.classify("désherber les potagers")).contains(new Suggestion(2, Source.RULE));
    }

    @Test
    void aKeywordPhraseMatchesOnlyAsAWhole() {
        ThemeClassifier classifier = new ThemeClassifier(THEMES, List.of());

        assertThat(classifier.classify("planter des pommes")).isEmpty();
        assertThat(classifier.classify("le laitier passe")).as("whole words only").isEmpty();
    }

    @Test
    void theOwnersFilingWinsOverKeywords() {
        ThemeClassifier classifier = new ThemeClassifier(THEMES, List.of(
                new Example("Graines de tomates cerises", 2),
                new Example("Tuteurer les tomates", 2),
                new Example("Sauce tomate pour les pâtes", 1)));

        assertThat(classifier.classify("Acheter du lait et des tomates")).as("3 notes, 2 in Jardin: below 80 %")
                .contains(new Suggestion(1, Source.RULE));
        assertThat(classifier.classify("Récolter les graines")).as("1 note only: not a clue").isEmpty();

        ThemeClassifier learned = new ThemeClassifier(THEMES, List.of(
                new Example("Graines de tomates cerises", 2),
                new Example("Tuteurer les tomates", 2)));
        assertThat(learned.classify("Acheter du lait pour arroser les tomates"))
                .contains(new Suggestion(2, Source.HISTORY));
    }

    @Test
    void aTieOrNothingSuggestsNothing() {
        ThemeClassifier classifier = new ThemeClassifier(THEMES, List.of());

        assertThat(classifier.classify("du lait pour le potager")).isEmpty();
        assertThat(classifier.classify("appeler le plombier")).isEmpty();
        assertThat(classifier.classify("")).isEmpty();
    }

    @Test
    void archivedThemesAreNeverSuggested() {
        ThemeClassifier classifier = new ThemeClassifier(List.of(ANCIEN), List.of(
                new Example("Tailler la haie", 4),
                new Example("Haie du fond", 4)));

        assertThat(classifier.classify("tailler la haie du potager")).isEmpty();
    }

    @Test
    void wordsAreFoldedAndCommonWordsIgnored() {
        assertThat(ThemeClassifier.words("Penser aux Œufs, à l'Été et aux pots !"))
                .containsExactly("oeuf", "ete", "pot");
    }
}
