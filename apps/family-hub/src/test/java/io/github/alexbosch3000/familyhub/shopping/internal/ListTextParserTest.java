// Reading quantities, units and catalog items from the lines of a shopping list.
package io.github.alexbosch3000.familyhub.shopping.internal;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alexbosch3000.familyhub.catalog.Aisle;
import io.github.alexbosch3000.familyhub.catalog.Item;
import io.github.alexbosch3000.familyhub.catalog.ItemKind;
import io.github.alexbosch3000.familyhub.catalog.StoreType;
import io.github.alexbosch3000.familyhub.catalog.Unit;
import io.github.alexbosch3000.familyhub.shopping.ProposedLine;
import java.util.List;
import org.junit.jupiter.api.Test;

class ListTextParserTest {

    private static final List<Item> CATALOG = List.of(
            item(1, "Pommes", Unit.KG), item(2, "Pommes de terre", Unit.KG), item(3, "Œufs", Unit.PIECE),
            item(4, "Lait", Unit.L), item(5, "Beurre", Unit.G), item(6, "Papier toilette", Unit.PACK),
            item(7, "Tomates", Unit.KG), item(8, "Riz", Unit.KG), item(9, "Huile d'olive", Unit.L));

    private static Item item(long id, String name, Unit unit) {
        return new Item(id, name, ItemKind.INGREDIENT, StoreType.SUPERMARKET, Aisle.GROCERY, unit, null);
    }

    private static ProposedLine one(String line) {
        List<ProposedLine> lines = ListTextParser.parse(List.of(line), CATALOG);
        assertThat(lines).hasSize(1);
        return lines.getFirst();
    }

    private static void expect(String line, String name, double quantity, Unit unit) {
        ProposedLine proposed = one(line);
        assertThat(proposed.name()).as(line).isEqualTo(name);
        assertThat(proposed.quantity()).as(line).isEqualTo(quantity);
        assertThat(proposed.unit()).as(line).isEqualTo(unit);
        assertThat(proposed.itemId()).as(line).isNotNull();
        assertThat(proposed.text()).isEqualTo(line);
    }

    @Test
    void readsQuantitiesAndUnitsBeforeOrAfterTheItem() {
        expect("2 kg pommes", "Pommes", 2, Unit.KG);
        expect("6 oeufs", "Œufs", 6, Unit.PIECE);
        expect("lait", "Lait", 1, Unit.L);
        expect("- Beurre 250g", "Beurre", 250, Unit.G);
        expect("Papier toilette x2", "Papier toilette", 2, Unit.PACK);
        expect("1. Riz", "Riz", 1, Unit.KG);
        expect("2 litres de lait", "Lait", 2, Unit.L);
        expect("☐ 1,5 kg de pommes de terre", "Pommes de terre", 1.5, Unit.KG);
        expect("50 cl d'huile d'olive", "Huile d'olive", 50, Unit.CL);
    }

    @Test
    void matchesSingularsPluralsAndSmallSpellingDifferences() {
        expect("Tomate", "Tomates", 1, Unit.KG);
        expect("POMMES", "Pommes", 1, Unit.KG);
        expect("oeuf", "Œufs", 1, Unit.PIECE);
        expect("papier toilete", "Papier toilette", 1, Unit.PACK);
    }

    @Test
    void proposesANewItemWhenNothingMatches() {
        ProposedLine line = one("lessive 2 paquets");

        assertThat(line.itemId()).isNull();
        assertThat(line.name()).isEqualTo("Lessive");
        assertThat(line.quantity()).isEqualTo(2);
        assertThat(line.unit()).isEqualTo(Unit.PACK);
        assertThat(line.newItem()).isNotNull();
        assertThat(line.newItem().aisle()).isEqualTo(Aisle.OTHER);
        assertThat(line.newItem().unit()).isEqualTo(Unit.PACK);
    }

    @Test
    void skipsLinesWithoutWords() {
        assertThat(ListTextParser.parse(List.of("", "- ", "12", "~ ~", "a"), CATALOG)).isEmpty();
    }

    @Test
    void keysIgnoreCaseAccentsLigaturesAndPlurals() {
        assertThat(ListTextParser.key("Crème fraîches")).isEqualTo("creme fraiche");
        assertThat(ListTextParser.key("Œufs")).isEqualTo("oeuf");
        assertThat(ListTextParser.key("Riz")).isEqualTo("riz");
        assertThat(ListTextParser.dice("papier toilette", "papier toilete")).isGreaterThan(0.9);
    }
}
