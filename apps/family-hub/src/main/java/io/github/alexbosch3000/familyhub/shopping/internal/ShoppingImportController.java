// Import of shopping lists from a photo, a PDF or pasted text: read and propose, then add what the family kept.
package io.github.alexbosch3000.familyhub.shopping.internal;

import io.github.alexbosch3000.familyhub.catalog.Aisle;
import io.github.alexbosch3000.familyhub.catalog.CatalogService.ItemData;
import io.github.alexbosch3000.familyhub.catalog.ItemKind;
import io.github.alexbosch3000.familyhub.catalog.Quantity;
import io.github.alexbosch3000.familyhub.catalog.StoreType;
import io.github.alexbosch3000.familyhub.catalog.Unit;
import io.github.alexbosch3000.familyhub.shared.Upload;
import io.github.alexbosch3000.familyhub.shopping.ProposedLine;
import io.github.alexbosch3000.familyhub.shopping.ShoppingList;
import io.github.alexbosch3000.familyhub.shopping.ShoppingService;
import io.github.alexbosch3000.familyhub.shopping.ShoppingService.ImportLine;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.jspecify.annotations.Nullable;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
class ShoppingImportController {

    private final ShoppingService shopping;

    ShoppingImportController(ShoppingService shopping) {
        this.shopping = shopping;
    }

    /** @param data the file content in base64, without the data: URL prefix; 10 MB at most once decoded */
    record UploadRequest(@NotBlank @Size(max = 255) String fileName, @NotBlank @Size(max = 14_000_000) String data) {

        Upload toUpload() {
            return Upload.fromBase64(fileName, data, Upload.MAX_BYTES);
        }
    }

    /** Exactly one of a photo (or PDF) and a text with one item per line. */
    record ReadListRequest(@Nullable @Valid UploadRequest photo, @Nullable @Size(max = 10_000) String text) {
    }

    record NewItemRequest(@NotBlank @Size(max = 80) String name, @NotNull ItemKind kind, @NotNull StoreType storeType,
            @NotNull Aisle aisle, @NotNull Unit unit, @Nullable @PositiveOrZero Long unitPriceCents) {
    }

    /** Exactly one of itemId (an existing item) and newItem (an item to create). */
    record ImportLineRequest(@Nullable Long itemId, @Nullable @Valid NewItemRequest newItem, @Positive double quantity,
            @NotNull Unit unit) {

        ImportLine toLine() {
            ItemData data = newItem == null ? null : new ItemData(newItem.name(), newItem.kind(),
                    newItem.storeType(), newItem.aisle(), newItem.unit(), newItem.unitPriceCents());
            return new ImportLine(itemId, data, new Quantity(quantity, unit));
        }
    }

    record ImportRequest(@NotEmpty @Size(max = 200) List<@Valid ImportLineRequest> lines) {
    }

    @PostMapping("/api/shopping/imports/read")
    List<ProposedLine> read(@Valid @RequestBody ReadListRequest request) {
        return shopping.readList(request.photo() == null ? null : request.photo().toUpload(), request.text());
    }

    @PostMapping("/api/shopping/lists/{id}/import")
    ShoppingList importLines(@PathVariable long id, @Valid @RequestBody ImportRequest request) {
        return shopping.importLines(id, request.lines().stream().map(ImportLineRequest::toLine).toList());
    }
}
