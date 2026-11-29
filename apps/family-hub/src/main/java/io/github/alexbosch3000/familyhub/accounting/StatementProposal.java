// What a bank statement holds, as read and categorised, for the family to check before importing it.
package io.github.alexbosch3000.familyhub.accounting;

import java.util.List;

public record StatementProposal(StatementFormat format, List<ProposedTransaction> lines) {
}
