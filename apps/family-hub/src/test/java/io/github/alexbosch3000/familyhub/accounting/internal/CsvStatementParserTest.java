// Reading CSV bank exports: Crédit Agricole's layout and the usual variants.
package io.github.alexbosch3000.familyhub.accounting.internal;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alexbosch3000.familyhub.Samples;
import io.github.alexbosch3000.familyhub.accounting.Direction;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class CsvStatementParserTest {

    @Test
    void readsCreditAgricoleExportWithPreambleMultilineLabelsAndWindows1252() throws Exception {
        List<StatementLine> lines = CsvStatementParser.parse(
                Files.readAllBytes(Samples.ROOT.resolve("statements/ca-export.csv")));

        assertThat(lines).hasSize(5);
        assertThat(lines.getFirst()).isEqualTo(new StatementLine(LocalDate.of(2026, 11, 3),
                "PAIEMENT PAR CARTE X1234 CARREFOUR MARKET 02/11", 4520, Direction.EXPENSE, null));
        assertThat(lines.get(1).label()).isEqualTo("PRLV SEPA EDF CLIENTS PARTICULIERS ECH/051126");
        assertThat(lines.get(2)).extracting(StatementLine::amountCents, StatementLine::direction)
                .containsExactly(234567L, Direction.INCOME);
        assertThat(lines.get(3).label()).isEqualTo("CB DÉCATHLON & CO 14/11");
    }

    @Test
    void readsASignedAmountColumnWithCommasAndIsoDates() {
        String csv = "﻿Date opération,Date valeur,Description,Montant\n"
                + "2026-11-02,2026-11-03,\"Loyer, novembre\",\"-850,00\"\n"
                + "2026-11-04,2026-11-04,Remboursement,\"1.234,56\"\n"
                + "Solde,,,\"4 000,00\"\n";

        List<StatementLine> lines = CsvStatementParser.parse(csv.getBytes(StandardCharsets.UTF_8));

        assertThat(lines).containsExactly(
                new StatementLine(LocalDate.of(2026, 11, 2), "Loyer, novembre", 85000, Direction.EXPENSE, null),
                new StatementLine(LocalDate.of(2026, 11, 4), "Remboursement", 123456, Direction.INCOME, null));
    }

    @Test
    void readsTabSeparatedShortYearsAndIgnoresAFileWithoutHeader() {
        String tsv = "Date\tLibellé\tDébit\tCrédit\n03/11/26\tCB BOULANGERIE\t4,50\t\n";

        assertThat(CsvStatementParser.parse(tsv.getBytes(StandardCharsets.UTF_8)))
                .containsExactly(new StatementLine(LocalDate.of(2026, 11, 3), "CB BOULANGERIE", 450,
                        Direction.EXPENSE, null));
        assertThat(CsvStatementParser.parse("bonjour;le;monde\n".getBytes(StandardCharsets.UTF_8))).isEmpty();
    }
}
