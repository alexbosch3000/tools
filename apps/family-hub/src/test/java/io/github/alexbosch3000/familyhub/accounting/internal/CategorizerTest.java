// Suggestion of a category for a statement line from the family's history and from known merchants.
package io.github.alexbosch3000.familyhub.accounting.internal;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alexbosch3000.familyhub.accounting.BudgetGroup;
import io.github.alexbosch3000.familyhub.accounting.Category;
import io.github.alexbosch3000.familyhub.accounting.Direction;
import io.github.alexbosch3000.familyhub.accounting.SourceType;
import io.github.alexbosch3000.familyhub.accounting.Transaction;
import io.github.alexbosch3000.familyhub.accounting.TransactionStatus;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class CategorizerTest {

    private static final LocalDate DAY = LocalDate.of(2026, 11, 3);
    private static final List<Category> CATEGORIES = List.of(
            new Category("courses", "Courses", Direction.EXPENSE, BudgetGroup.NEEDS, null, 1),
            new Category("loisirs", "Loisirs", Direction.EXPENSE, BudgetGroup.WANTS, null, 2),
            new Category("salaires", "Salaires", Direction.INCOME, null, null, 3));

    private static Transaction approved(String label, String category, Direction direction) {
        return new Transaction(1, DAY, label, 1000, direction, category, category, null, TransactionStatus.APPROVED,
                SourceType.MANUAL, null, null, null, null, null);
    }

    private static StatementLine line(String label, Direction direction) {
        return new StatementLine(DAY, label, 1000, direction, null);
    }

    @Test
    void theFamilysHistoryWinsOverTheKeywordTable() {
        Categorizer categorizer = new Categorizer(CATEGORIES, List.of(
                approved("CB CARREFOUR 01/10", "loisirs", Direction.EXPENSE),
                approved("CB CARREFOUR 08/10", "loisirs", Direction.EXPENSE),
                approved("CB CARREFOUR 15/10", "courses", Direction.EXPENSE)));

        assertThat(categorizer.categorize(line("PAIEMENT PAR CARTE X1234 CARREFOUR 02/11", Direction.EXPENSE)))
                .isEqualTo("loisirs");
    }

    @Test
    void keywordsApplyOnlyWhenTheCategoryExistsWithTheLinesDirection() {
        Categorizer categorizer = new Categorizer(CATEGORIES, List.of());

        assertThat(categorizer.categorize(line("CB LIDL 0123", Direction.EXPENSE))).isEqualTo("courses");
        assertThat(categorizer.categorize(line("AVOIR LIDL", Direction.INCOME))).isNull();
        assertThat(categorizer.categorize(line("PRLV SEPA EDF", Direction.EXPENSE))).as("no energie category")
                .isNull();
        assertThat(categorizer.categorize(line("VIR SEPA SALAIRE ACME", Direction.INCOME))).isEqualTo("salaires");
    }

    @Test
    void anUnknownMerchantIsLeftForTheFamily() {
        assertThat(new Categorizer(CATEGORIES, List.of()).categorize(line("CB BOUTIQUE INCONNUE", Direction.EXPENSE)))
                .isNull();
    }
}
