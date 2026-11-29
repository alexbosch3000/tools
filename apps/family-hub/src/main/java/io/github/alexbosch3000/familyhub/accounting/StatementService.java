// Public API of the bank statement import: read a statement into categorised proposals, then record the kept lines.
package io.github.alexbosch3000.familyhub.accounting;

import io.github.alexbosch3000.familyhub.accounting.internal.AccountingRepository;
import io.github.alexbosch3000.familyhub.accounting.internal.AccountingRepository.TransactionRow;
import io.github.alexbosch3000.familyhub.accounting.internal.Categorizer;
import io.github.alexbosch3000.familyhub.accounting.internal.CsvStatementParser;
import io.github.alexbosch3000.familyhub.accounting.internal.LabelKeys;
import io.github.alexbosch3000.familyhub.accounting.internal.OfxParser;
import io.github.alexbosch3000.familyhub.accounting.internal.PrintedStatementParser;
import io.github.alexbosch3000.familyhub.accounting.internal.StatementLine;
import io.github.alexbosch3000.familyhub.family.MemberService;
import io.github.alexbosch3000.familyhub.ocr.DocumentReader;
import io.github.alexbosch3000.familyhub.ocr.Layout;
import io.github.alexbosch3000.familyhub.shared.InvalidRequestException;
import io.github.alexbosch3000.familyhub.shared.NotFoundException;
import io.github.alexbosch3000.familyhub.shared.Upload;
import io.opentelemetry.instrumentation.annotations.WithSpan;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Nothing is recorded when reading: the family checks the proposals, sets the missing categories, then
 * imports. Each line carries a source reference built from the bank's identifier (OFX) or from its
 * content, so that importing the same statement again, or an overlapping one, records each operation once.
 */
@Service
public class StatementService {

    private static final Logger LOG = LoggerFactory.getLogger(StatementService.class);
    public static final int MAX_LINES = 500;
    private static final int HISTORY_MONTHS = 18;
    private static final int DUPLICATE_DAYS = 3;
    private static final Pattern SOURCE_REF = Pattern.compile("(ofx|line):[A-Za-z0-9:._/+-]{1,100}");

    private final AccountingService accounting;
    private final AccountingRepository repository;
    private final DocumentReader documents;
    private final MemberService members;
    private final Clock clock;

    StatementService(AccountingService accounting, AccountingRepository repository, DocumentReader documents,
            MemberService members, Clock clock) {
        this.accounting = accounting;
        this.repository = repository;
        this.documents = documents;
        this.members = members;
        this.clock = clock;
    }

    /** A category to create during the import, or to reuse when the family already has one of that name. */
    public record NewCategory(String name, Direction direction, @Nullable BudgetGroup group) {
    }

    /** A line kept by the family; exactly one of categoryCode and newCategory is set. */
    public record ImportedLine(LocalDate day, String label, long amountCents, @Nullable String categoryCode,
            @Nullable NewCategory newCategory, String sourceRef) {
    }

    /** @param status PENDING (to approve) or APPROVED */
    public record ImportData(@Nullable Long accountId, TransactionStatus status, List<ImportedLine> lines) {
    }

    @WithSpan
    public StatementProposal read(Upload file, @Nullable Long accountId) {
        validateAccount(accountId);
        byte[] bytes = file.bytes();
        String start = new String(bytes, 0, Math.min(bytes.length, 2048), StandardCharsets.ISO_8859_1);
        StatementFormat format;
        List<StatementLine> lines;
        if (OfxParser.isOfx(start)) {
            format = StatementFormat.OFX;
            lines = OfxParser.parse(bytes);
        } else if (file.isPdf() || file.isImage()) {
            format = file.isPdf() ? StatementFormat.PDF : StatementFormat.PHOTO;
            lines = PrintedStatementParser.parse(documents.read(file, Layout.TABLE), LocalDate.now(clock));
        } else {
            format = StatementFormat.CSV;
            lines = CsvStatementParser.parse(bytes);
        }
        if (lines.isEmpty()) {
            throw new InvalidRequestException("Aucune opération reconnue : OFX, CSV, PDF ou photo.");
        }
        if (lines.size() > MAX_LINES) {
            throw new InvalidRequestException(
                    "Relevé trop long (" + MAX_LINES + " opérations au plus) : exportez une période plus courte.");
        }
        LOG.atInfo().addKeyValue("statement.format", format).addKeyValue("statement.lines", lines.size())
                .log("Bank statement read");
        return new StatementProposal(format, propose(lines, accountId));
    }

    @Transactional
    @WithSpan
    public ImportResult importStatement(ImportData data) {
        if (data.status() != TransactionStatus.PENDING && data.status() != TransactionStatus.APPROVED) {
            throw new InvalidRequestException("Une opération importée est à approuver ou approuvée.");
        }
        validateAccount(data.accountId());
        Long memberId = members.currentMemberId().orElse(null);
        LocalDateTime now = LocalDateTime.now(clock);
        Map<String, Category> byName = new HashMap<>();
        List<Category> created = new ArrayList<>();
        Set<String> codes = new HashSet<>();
        accounting.categories().forEach(c -> {
            byName.putIfAbsent(nameKey(c.name(), c.direction()), c);
            codes.add(c.code());
        });
        Set<String> seen = new HashSet<>();
        int inserted = 0;
        int skipped = 0;
        for (ImportedLine line : data.lines()) {
            if (!SOURCE_REF.matcher(line.sourceRef()).matches()) {
                throw new InvalidRequestException("Référence d'opération invalide.");
            }
            boolean known = repository.findBySource(SourceType.IMPORT, line.sourceRef()).isPresent();
            if (!seen.add(line.sourceRef()) || known) {
                skipped++;
                continue;
            }
            String code = categoryOf(line, codes, byName, created);
            String merchant = LabelKeys.merchant(line.label());
            long id = repository.insertTransaction(new TransactionRow(line.day(), line.label().strip(),
                    line.amountCents(), code, data.accountId(), data.status(), SourceType.IMPORT, line.sourceRef(),
                    merchant.isEmpty() ? null : merchant, memberId), now);
            if (data.status() == TransactionStatus.APPROVED) {
                repository.approve(id, memberId, now);
            }
            inserted++;
        }
        LOG.atInfo().addKeyValue("statement.created", inserted).addKeyValue("statement.skipped", skipped)
                .addKeyValue("member.id", memberId).log("Bank statement imported");
        return new ImportResult(inserted, skipped, created);
    }

    private String categoryOf(ImportedLine line, Set<String> codes, Map<String, Category> byName,
            List<Category> created) {
        if ((line.categoryCode() == null) == (line.newCategory() == null)) {
            throw new InvalidRequestException("Choisissez une catégorie pour chaque ligne cochée.");
        }
        if (line.categoryCode() != null) {
            if (!codes.contains(line.categoryCode())) {
                throw new NotFoundException("Catégorie introuvable.");
            }
            return line.categoryCode();
        }
        NewCategory wanted = line.newCategory();
        Category category = byName.get(nameKey(wanted.name(), wanted.direction()));
        if (category == null) {
            category = accounting.createCategory(wanted.name(), wanted.direction(), wanted.group(), null);
            byName.put(nameKey(category.name(), category.direction()), category);
            codes.add(category.code());
            created.add(category);
        }
        return category.code();
    }

    private List<ProposedTransaction> propose(List<StatementLine> lines, @Nullable Long accountId) {
        LocalDate today = LocalDate.now(clock);
        Categorizer categorizer = new Categorizer(accounting.categories(),
                repository.findTransactions(today.minusMonths(HISTORY_MONTHS), today));
        LocalDate first = lines.stream().map(StatementLine::day).min(LocalDate::compareTo).orElse(today);
        LocalDate last = lines.stream().map(StatementLine::day).max(LocalDate::compareTo).orElse(today);
        List<Transaction> nearby = repository.findTransactions(first.minusDays(DUPLICATE_DAYS),
                last.plusDays(DUPLICATE_DAYS));
        Map<String, Integer> ranks = new HashMap<>();
        List<ProposedTransaction> result = new ArrayList<>();
        for (StatementLine line : lines) {
            String ref = sourceRef(line, accountId, ranks);
            boolean imported = repository.findBySource(SourceType.IMPORT, ref).isPresent();
            Long duplicate = imported ? null : nearby.stream()
                    .filter(t -> t.amountCents() == line.amountCents() && t.direction() == line.direction())
                    .filter(t -> Math.abs(t.day().toEpochDay() - line.day().toEpochDay()) <= DUPLICATE_DAYS)
                    .map(Transaction::id).findFirst().orElse(null);
            result.add(new ProposedTransaction(line.day(), line.label(), line.amountCents(), line.direction(),
                    categorizer.categorize(line), ref, imported, duplicate));
        }
        return result;
    }

    /**
     * The bank's identifier when the format has one; otherwise a hash of the account, day, amount,
     * direction and merchant, numbered when the same operation appears several times in one file.
     */
    private static String sourceRef(StatementLine line, @Nullable Long accountId, Map<String, Integer> ranks) {
        String account = accountId == null ? "0" : accountId.toString();
        if (line.fitId() != null) {
            String fitId = line.fitId().replaceAll("[^A-Za-z0-9._/+-]", "");
            if (!fitId.isEmpty() && fitId.length() <= 80) {
                return "ofx:" + account + ":" + fitId;
            }
        }
        String key = String.join("|", account, line.day().toString(), Long.toString(line.amountCents()),
                line.direction().name(), LabelKeys.merchant(line.label()));
        int rank = ranks.merge(key, 1, Integer::sum);
        return "line:" + sha256(key + "|" + rank);
    }

    private static String sha256(String text) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(text.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private void validateAccount(@Nullable Long accountId) {
        if (accountId != null && accounting.accounts().stream().noneMatch(a -> a.id() == accountId)) {
            throw new NotFoundException("Compte introuvable.");
        }
    }

    private static String nameKey(String name, Direction direction) {
        return direction + "|" + name.strip().toLowerCase(Locale.FRENCH);
    }
}
