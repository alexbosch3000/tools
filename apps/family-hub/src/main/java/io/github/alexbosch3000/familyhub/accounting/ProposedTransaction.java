// An operation read from a bank statement, proposed to the family before it is recorded.
package io.github.alexbosch3000.familyhub.accounting;

import java.time.LocalDate;
import org.jspecify.annotations.Nullable;

/**
 * @param categoryCode        suggested category, null when nothing in the family's history or the known
 *                            merchants matched
 * @param sourceRef           identifies the operation within the account, so that importing it twice adds it once
 * @param alreadyImported     whether an earlier import already recorded this operation
 * @param possibleDuplicateId a transaction already recorded with the same amount and direction within three
 *                            days, which may be the same operation entered by hand or by another import
 */
public record ProposedTransaction(LocalDate day, String label, long amountCents, Direction direction,
        @Nullable String categoryCode, String sourceRef, boolean alreadyImported,
        @Nullable Long possibleDuplicateId) {
}
