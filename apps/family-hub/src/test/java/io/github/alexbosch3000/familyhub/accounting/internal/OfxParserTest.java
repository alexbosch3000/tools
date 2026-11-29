// Reading OFX bank exports: SGML with unclosed tags in Windows-1252, and XML.
package io.github.alexbosch3000.familyhub.accounting.internal;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alexbosch3000.familyhub.Samples;
import io.github.alexbosch3000.familyhub.accounting.Direction;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class OfxParserTest {

    @Test
    void readsAnSgmlExportInWindows1252() throws Exception {
        byte[] bytes = Files.readAllBytes(Samples.ROOT.resolve("statements/ca-export.ofx"));

        List<StatementLine> lines = OfxParser.parse(bytes);

        assertThat(lines).hasSize(5);
        assertThat(lines.getFirst()).isEqualTo(new StatementLine(LocalDate.of(2026, 11, 3),
                "PAIEMENT PAR CARTE X1234 CARREFOUR MARKET 02/11", 4520, Direction.EXPENSE, "2026110300001"));
        assertThat(lines.get(2).direction()).isEqualTo(Direction.INCOME);
        assertThat(lines.get(2).amountCents()).isEqualTo(234567);
        assertThat(lines.get(3).label()).isEqualTo("CB DÉCATHLON & CO 14/11");
        assertThat(lines.get(3).amountCents()).as("comma decimal").isEqualTo(1290);
    }

    @Test
    void readsAnXmlExportAndSkipsIncompleteTransactions() {
        String xml = """
                <?xml version="1.0" encoding="UTF-8"?><?OFX OFXHEADER="200" VERSION="211"?>
                <OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKTRANLIST>
                <STMTTRN><TRNTYPE>DEBIT</TRNTYPE><DTPOSTED>20261231120000[+1:CET]</DTPOSTED><TRNAMT>-9.99</TRNAMT>
                <FITID>A1</FITID><NAME>NETFLIX.COM</NAME><MEMO>NETFLIX.COM</MEMO></STMTTRN>
                <STMTTRN><TRNTYPE>DEBIT</TRNTYPE><TRNAMT>-1.00</TRNAMT><NAME>NO DATE</NAME></STMTTRN>
                </BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>""";

        List<StatementLine> lines = OfxParser.parse(xml.getBytes(StandardCharsets.UTF_8));

        assertThat(lines).containsExactly(new StatementLine(LocalDate.of(2026, 12, 31), "NETFLIX.COM", 999,
                Direction.EXPENSE, "A1"));
        assertThat(OfxParser.isOfx(xml)).isTrue();
        assertThat(OfxParser.isOfx("Date;Libellé;Débit")).isFalse();
    }
}
