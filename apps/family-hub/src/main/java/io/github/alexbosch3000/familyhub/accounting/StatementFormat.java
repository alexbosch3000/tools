// The kind of bank statement a file was read as.
package io.github.alexbosch3000.familyhub.accounting;

public enum StatementFormat {
    /** Bank export in the OFX standard: exact, with the bank's own operation identifiers. */
    OFX,
    /** Bank export as CSV: exact. */
    CSV,
    /** PDF statement: its text layer, or its pages read by OCR when scanned. */
    PDF,
    /** Photo of a paper statement, read by OCR. */
    PHOTO
}
