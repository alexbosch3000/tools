// Public API of the to-do module: lists and items, with repeating chores.
package io.github.alexbosch3000.familyhub.todo;

import io.github.alexbosch3000.familyhub.family.Member;
import io.github.alexbosch3000.familyhub.family.MemberService;
import io.github.alexbosch3000.familyhub.ocr.DocumentReader;
import io.github.alexbosch3000.familyhub.ocr.Layout;
import io.github.alexbosch3000.familyhub.ocr.TextLine;
import io.github.alexbosch3000.familyhub.shared.ConflictException;
import io.github.alexbosch3000.familyhub.shared.InvalidRequestException;
import io.github.alexbosch3000.familyhub.shared.NotFoundException;
import io.github.alexbosch3000.familyhub.shared.Upload;
import io.github.alexbosch3000.familyhub.todo.internal.TaskTextParser;
import io.github.alexbosch3000.familyhub.todo.internal.TodoMetrics;
import io.github.alexbosch3000.familyhub.todo.internal.TodoRepository;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TodoService {

    private static final int MAX_SCHEDULED_DAYS = 400;

    private final TodoRepository repository;
    private final MemberService members;
    private static final int MAX_IMPORTED_LINES = 100;

    private final TodoMetrics metrics;
    private final DocumentReader documents;
    private final Clock clock;

    TodoService(TodoRepository repository, MemberService members, TodoMetrics metrics, DocumentReader documents,
            Clock clock) {
        this.repository = repository;
        this.members = members;
        this.metrics = metrics;
        this.documents = documents;
        this.clock = clock;
    }

    public record TodoItemData(long listId, String title, @Nullable String notes, @Nullable Long assigneeId,
            @Nullable LocalDateTime startAt, @Nullable LocalDateTime dueAt, @Nullable Priority priority,
            @Nullable Repeat repeat) {
    }

    public List<TodoList> lists() {
        return repository.findLists();
    }

    @Transactional
    public TodoList createList(String name) {
        ensureListNameFree(name, null);
        long id = repository.insertList(name.trim(), LocalDateTime.now(clock));
        return list(id);
    }

    @Transactional
    public TodoList renameList(long id, String name) {
        list(id);
        ensureListNameFree(name, id);
        repository.renameList(id, name.trim());
        return list(id);
    }

    @Transactional
    public void deleteList(long id) {
        list(id);
        repository.deleteList(id);
    }

    /** Items, optionally filtered; open items first by due date, then the most recently done. */
    public List<TodoItem> items(@Nullable Long listId, @Nullable Long assigneeId, boolean includeDone) {
        return repository.findItems(listId, assigneeId, includeDone);
    }

    /** Items meeting the days from {@code from} to {@code to} inclusive, for the planning. */
    public List<TodoItem> scheduled(LocalDate from, LocalDate to) {
        if (to.isBefore(from) || ChronoUnit.DAYS.between(from, to) > MAX_SCHEDULED_DAYS) {
            throw new InvalidRequestException("Période invalide (400 jours au plus).");
        }
        return repository.findScheduled(from.atStartOfDay(), to.plusDays(1).atStartOfDay());
    }

    public List<TodoItem> openItems() {
        return repository.findItems(null, null, false);
    }

    public TodoItem get(long id) {
        return repository.findItem(id).orElseThrow(() -> new NotFoundException("Tâche introuvable."));
    }

    @Transactional
    public TodoItem create(TodoItemData data) {
        return get(repository.insertItem(validated(data), LocalDateTime.now(clock)));
    }

    @Transactional
    public TodoItem update(long id, TodoItemData data) {
        get(id);
        repository.updateItem(id, validated(data));
        return get(id);
    }

    @Transactional
    public void delete(long id) {
        get(id);
        repository.deleteItem(id);
    }

    /**
     * Reads tasks from a photo or a PDF of a to-do list, or from pasted text, one task per line. Nothing
     * is saved: the family checks the proposals, then {@link #importTasks} adds them.
     */
    public List<ProposedTask> readTasks(@Nullable Upload photo, @Nullable String text) {
        if ((photo == null) == (text == null)) {
            throw new InvalidRequestException("Envoyez une photo ou un texte, pas les deux.");
        }
        List<String> lines = photo != null
                ? documents.read(photo, Layout.LIST).stream().map(TextLine::text).toList()
                : text.lines().toList();
        if (lines.size() > MAX_IMPORTED_LINES) {
            throw new InvalidRequestException("Liste trop longue (" + MAX_IMPORTED_LINES + " lignes au plus).");
        }
        return TaskTextParser.parse(lines, LocalDate.now(clock));
    }

    /** Adds the tasks kept from an imported list, all or none. */
    @Transactional
    public List<TodoItem> importTasks(long listId, List<TodoItemData> tasks) {
        LocalDateTime now = LocalDateTime.now(clock);
        List<TodoItem> created = new ArrayList<>();
        for (TodoItemData task : tasks) {
            if (task.listId() != listId) {
                throw new InvalidRequestException("Toutes les tâches importées vont dans la même liste.");
            }
            created.add(get(repository.insertItem(validated(task), now)));
        }
        return created;
    }

    /** Completing a repeating item with a due date creates its next occurrence. */
    @Transactional
    public TodoItem setDone(long id, boolean done) {
        TodoItem item = get(id);
        LocalDateTime now = LocalDateTime.now(clock).truncatedTo(ChronoUnit.MINUTES);
        repository.setDone(id, done, done ? now : null);
        if (done && !item.done()) {
            metrics.completed();
        }
        if (done && !item.done() && item.repeat() != null && item.dueAt() != null) {
            LocalDateTime nextDue = item.repeat().next(item.dueAt(), now);
            LocalDateTime nextStart = item.startAt() == null ? null
                    : nextDue.minus(Duration.between(item.startAt(), item.dueAt()));
            repository.insertItem(new TodoItemData(item.listId(), item.title(), item.notes(), item.assigneeId(),
                    nextStart, nextDue, item.priority(), item.repeat()), now);
        }
        return get(id);
    }

    private TodoList list(long id) {
        return repository.findLists().stream().filter(l -> l.id() == id).findFirst()
                .orElseThrow(() -> new NotFoundException("Liste introuvable."));
    }

    private TodoItemData validated(TodoItemData data) {
        list(data.listId());
        if (data.assigneeId() != null && members.list().stream().map(Member::id)
                .noneMatch(id -> id.equals(data.assigneeId()))) {
            throw new InvalidRequestException("Membre inconnu.");
        }
        if (data.repeat() != null && data.dueAt() == null) {
            throw new InvalidRequestException("Une tâche répétée a besoin d'une échéance.");
        }
        LocalDateTime due = data.dueAt() == null ? null : data.dueAt().truncatedTo(ChronoUnit.MINUTES);
        LocalDateTime start = data.startAt() == null ? null : data.startAt().truncatedTo(ChronoUnit.MINUTES);
        if (start != null && due != null && start.isAfter(due)) {
            throw new InvalidRequestException("Le début doit précéder l'échéance.");
        }
        return new TodoItemData(data.listId(), data.title().trim(), data.notes() == null ? "" : data.notes(),
                data.assigneeId(), start, due, data.priority() == null ? Priority.NORMAL : data.priority(),
                data.repeat());
    }

    private void ensureListNameFree(String name, @Nullable Long exceptId) {
        if (repository.listNameTaken(name.trim(), exceptId)) {
            throw new ConflictException("Une liste porte déjà ce nom.");
        }
    }
}
