-- Transactions imported from a bank statement get the source IMPORT; their source_ref identifies the
-- statement line so that importing the same file twice adds nothing. SQLite cannot alter a CHECK
-- constraint, so the table is rebuilt with the same columns, data, constraints and index. No table
-- references ledger_transaction.
CREATE TABLE ledger_transaction_new (
    id            INTEGER PRIMARY KEY,
    day           TEXT    NOT NULL,
    label         TEXT    NOT NULL,
    amount_cents  INTEGER NOT NULL CHECK (amount_cents >= 0),
    category_code TEXT    NOT NULL REFERENCES budget_category (code),
    account_id    INTEGER REFERENCES account (id),
    status        TEXT    NOT NULL CHECK (status IN ('PLANNED', 'PENDING', 'APPROVED')),
    source_type   TEXT    NOT NULL CHECK (source_type IN ('MANUAL', 'PLANNING', 'SHOPPING', 'RECURRING', 'IMPORT')),
    source_ref    TEXT,
    supplier      TEXT,
    created_by    INTEGER REFERENCES member (id) ON DELETE SET NULL,
    approved_by   INTEGER REFERENCES member (id) ON DELETE SET NULL,
    approved_at   TEXT,
    created_at    TEXT    NOT NULL,
    UNIQUE (source_type, source_ref)
);

INSERT INTO ledger_transaction_new (id, day, label, amount_cents, category_code, account_id, status, source_type,
                                    source_ref, supplier, created_by, approved_by, approved_at, created_at)
SELECT id, day, label, amount_cents, category_code, account_id, status, source_type,
       source_ref, supplier, created_by, approved_by, approved_at, created_at
FROM ledger_transaction;

DROP TABLE ledger_transaction;
ALTER TABLE ledger_transaction_new RENAME TO ledger_transaction;
CREATE INDEX ledger_transaction_day ON ledger_transaction (day);
