// Bank statement import for parents: read a statement into proposals, then record the lines the family kept.
package io.github.alexbosch3000.familyhub.accounting.internal;

import io.github.alexbosch3000.familyhub.accounting.BudgetGroup;
import io.github.alexbosch3000.familyhub.accounting.Direction;
import io.github.alexbosch3000.familyhub.accounting.ImportResult;
import io.github.alexbosch3000.familyhub.accounting.StatementProposal;
import io.github.alexbosch3000.familyhub.accounting.StatementService;
import io.github.alexbosch3000.familyhub.accounting.StatementService.ImportData;
import io.github.alexbosch3000.familyhub.accounting.StatementService.ImportedLine;
import io.github.alexbosch3000.familyhub.accounting.StatementService.NewCategory;
import io.github.alexbosch3000.familyhub.accounting.TransactionStatus;
import io.github.alexbosch3000.familyhub.shared.Upload;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;
import org.jspecify.annotations.Nullable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
class StatementController {

    private final StatementService statements;

    StatementController(StatementService statements) {
        this.statements = statements;
    }

    /** @param data the file content in base64, without the data: URL prefix; 10 MB at most once decoded */
    record UploadRequest(@NotBlank @Size(max = 255) String fileName, @NotBlank @Size(max = 14_000_000) String data) {
    }

    /** @param accountId the account the statement is for; it keeps operations of two accounts apart */
    record ReadStatementRequest(@NotNull @Valid UploadRequest file, @Nullable Long accountId) {
    }

    record NewCategoryRequest(@NotBlank @Size(max = 60) String name, @NotNull Direction direction,
            @Nullable BudgetGroup group) {
    }

    /** Exactly one of categoryCode (an existing category) and newCategory (one to create). */
    record ImportedLineRequest(@NotNull LocalDate day, @NotBlank @Size(max = 120) String label,
            @PositiveOrZero long amountCents, @Nullable String categoryCode,
            @Nullable @Valid NewCategoryRequest newCategory, @NotBlank @Size(max = 120) String sourceRef) {

        ImportedLine toLine() {
            NewCategory category = newCategory == null ? null
                    : new NewCategory(newCategory.name(), newCategory.direction(), newCategory.group());
            return new ImportedLine(day, label, amountCents, categoryCode, category, sourceRef);
        }
    }

    /** @param status PENDING (to approve) or APPROVED */
    record ImportStatementRequest(@Nullable Long accountId, @NotNull TransactionStatus status,
            @NotEmpty @Size(max = StatementService.MAX_LINES) List<@Valid ImportedLineRequest> lines) {
    }

    @PostMapping("/api/accounting/imports/read")
    StatementProposal read(@Valid @RequestBody ReadStatementRequest request) {
        Upload file = Upload.fromBase64(request.file().fileName(), request.file().data(), Upload.MAX_BYTES);
        return statements.read(file, request.accountId());
    }

    @PostMapping("/api/accounting/imports")
    ImportResult importStatement(@Valid @RequestBody ImportStatementRequest request) {
        return statements.importStatement(new ImportData(request.accountId(), request.status(),
                request.lines().stream().map(ImportedLineRequest::toLine).toList()));
    }
}
