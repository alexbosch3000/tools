// A task read from a photographed or pasted to-do list, as proposed to the family before it is added.
package io.github.alexbosch3000.familyhub.todo;

import java.time.LocalDateTime;
import org.jspecify.annotations.Nullable;

/**
 * @param text  the line as read, for the family to check the reading
 * @param dueAt the due date found in the line ("avant le 12/11", "demain", "lundi"), at 18:00; null when none
 */
public record ProposedTask(String text, String title, @Nullable LocalDateTime dueAt, Priority priority) {
}
