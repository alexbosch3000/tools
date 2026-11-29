// To-do API: lists and items.
package io.github.alexbosch3000.familyhub.todo.internal;

import io.github.alexbosch3000.familyhub.shared.Upload;
import io.github.alexbosch3000.familyhub.todo.Priority;
import io.github.alexbosch3000.familyhub.todo.ProposedTask;
import io.github.alexbosch3000.familyhub.todo.Repeat;
import io.github.alexbosch3000.familyhub.todo.TodoItem;
import io.github.alexbosch3000.familyhub.todo.TodoList;
import io.github.alexbosch3000.familyhub.todo.TodoService;
import io.github.alexbosch3000.familyhub.todo.TodoService.TodoItemData;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/todo")
class TodoController {

    private final TodoService todos;

    TodoController(TodoService todos) {
        this.todos = todos;
    }

    record TodoListRequest(@NotBlank @Size(max = 60) String name) {
    }

    record TodoItemRequest(@NotNull Long listId, @NotBlank @Size(max = 200) String title,
            @Nullable @Size(max = 4000) String notes, @Nullable Long assigneeId,
            @Nullable LocalDateTime startAt, @Nullable LocalDateTime dueAt, @Nullable Priority priority,
            @Nullable Repeat repeat) {

        TodoItemData toData() {
            return new TodoItemData(listId, title, notes, assigneeId, startAt, dueAt, priority, repeat);
        }
    }

    record TodoDoneRequest(boolean done) {
    }

    /** @param data the file content in base64, without the data: URL prefix; 10 MB at most once decoded */
    record UploadRequest(@NotBlank @Size(max = 255) String fileName, @NotBlank @Size(max = 14_000_000) String data) {
    }

    /** Exactly one of a photo (or PDF) and a text with one task per line. */
    record ReadTasksRequest(@Nullable @Valid UploadRequest photo, @Nullable @Size(max = 10_000) String text) {
    }

    record ImportTaskRequest(@NotBlank @Size(max = 200) String title, @Nullable LocalDateTime dueAt,
            @Nullable Priority priority, @Nullable Long assigneeId) {
    }

    record ImportTasksRequest(@NotEmpty @Size(max = 100) List<@Valid ImportTaskRequest> tasks) {
    }

    @GetMapping("/lists")
    List<TodoList> lists() {
        return todos.lists();
    }

    @PostMapping("/lists")
    @ResponseStatus(HttpStatus.CREATED)
    TodoList createList(@Valid @RequestBody TodoListRequest request) {
        return todos.createList(request.name());
    }

    @PutMapping("/lists/{id}")
    TodoList renameList(@PathVariable long id, @Valid @RequestBody TodoListRequest request) {
        return todos.renameList(id, request.name());
    }

    @DeleteMapping("/lists/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteList(@PathVariable long id) {
        todos.deleteList(id);
    }

    @GetMapping("/items")
    List<TodoItem> items(@RequestParam(required = false) @Nullable Long listId,
            @RequestParam(required = false) @Nullable Long assigneeId,
            @RequestParam(defaultValue = "false") boolean includeDone) {
        return todos.items(listId, assigneeId, includeDone);
    }

    /** Items whose start-to-due span (or single date) meets the period, done ones included. */
    @GetMapping("/scheduled")
    List<TodoItem> scheduled(@RequestParam LocalDate from, @RequestParam LocalDate to) {
        return todos.scheduled(from, to);
    }

    @PostMapping("/imports/read")
    List<ProposedTask> readTasks(@Valid @RequestBody ReadTasksRequest request) {
        Upload photo = request.photo() == null ? null
                : Upload.fromBase64(request.photo().fileName(), request.photo().data(), Upload.MAX_BYTES);
        return todos.readTasks(photo, request.text());
    }

    @PostMapping("/lists/{id}/import")
    @ResponseStatus(HttpStatus.CREATED)
    List<TodoItem> importTasks(@PathVariable long id, @Valid @RequestBody ImportTasksRequest request) {
        return todos.importTasks(id, request.tasks().stream()
                .map(t -> new TodoItemData(id, t.title(), null, t.assigneeId(), null, t.dueAt(), t.priority(), null))
                .toList());
    }

    @PostMapping("/items")
    @ResponseStatus(HttpStatus.CREATED)
    TodoItem create(@Valid @RequestBody TodoItemRequest request) {
        return todos.create(request.toData());
    }

    @PutMapping("/items/{id}")
    TodoItem update(@PathVariable long id, @Valid @RequestBody TodoItemRequest request) {
        return todos.update(id, request.toData());
    }

    @PutMapping("/items/{id}/done")
    TodoItem done(@PathVariable long id, @RequestBody TodoDoneRequest request) {
        return todos.setDone(id, request.done());
    }

    @DeleteMapping("/items/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable long id) {
        todos.delete(id);
    }
}
