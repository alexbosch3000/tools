// Outcome of a statement import: operations recorded, operations already there, categories created on the way.
package io.github.alexbosch3000.familyhub.accounting;

import java.util.List;

public record ImportResult(int created, int skipped, List<Category> categoriesCreated) {
}
