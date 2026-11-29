// A line read from a photographed or pasted shopping list, as proposed to the family before it is added.
package io.github.alexbosch3000.familyhub.shopping;

import io.github.alexbosch3000.familyhub.catalog.CatalogService.ItemData;
import io.github.alexbosch3000.familyhub.catalog.Unit;
import org.jspecify.annotations.Nullable;

/**
 * @param text    the line as read, for the family to check the reading
 * @param itemId  the catalog item it was matched to, null when none matched
 * @param name    the matched item's name, or the name read when nothing matched
 * @param newItem the item to create in the catalog when nothing matched, null otherwise
 */
public record ProposedLine(String text, @Nullable Long itemId, String name, double quantity, Unit unit,
        @Nullable ItemData newItem) {
}
