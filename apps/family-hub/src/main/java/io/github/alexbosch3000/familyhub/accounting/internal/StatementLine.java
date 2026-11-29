// One operation read from a bank statement, whatever its format.
package io.github.alexbosch3000.familyhub.accounting.internal;

import io.github.alexbosch3000.familyhub.accounting.Direction;
import java.time.LocalDate;
import org.jspecify.annotations.Nullable;

/**
 * @param amountCents positive amount; the direction says whether it went out or came in
 * @param fitId       the bank's own identifier of the operation (OFX FITID), null when the format has none
 */
public record StatementLine(LocalDate day, String label, long amountCents, Direction direction,
        @Nullable String fitId) {

    /** Longest label kept, the limit of a transaction label. */
    public static final int MAX_LABEL = 120;

    public StatementLine {
        label = label.strip().replaceAll("\\s+", " ");
        if (label.length() > MAX_LABEL) {
            label = label.substring(0, MAX_LABEL).strip();
        }
    }
}
