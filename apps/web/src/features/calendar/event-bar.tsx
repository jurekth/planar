import type { Todo } from "@newfront/domain";
import { CheckIcon } from "@newfront/ui/components/icons";
import {
  eventLabel,
  eventTitle,
  isBar,
  isPast,
  runsOver,
  tiny,
  type Bar,
} from "@newfront/data/events";

const TodoMark = ({ done }: { done: boolean }) => (
  <i className="todo-mark" aria-hidden="true">
    {done && <CheckIcon size={10} />}
  </i>
);

/** Completes a todo where it is listed. */
export function TodoCheck({
  todo,
  onCheck,
}: {
  todo: Todo;
  onCheck: (todo: Todo) => void;
}) {
  const done = !!todo.content.done;
  return (
    <button
      type="button"
      role="checkbox"
      className="todo-mark-button"
      data-control
      aria-checked={done}
      aria-label={`Complete ${todo.content.title}`}
      onClick={() => onCheck(todo)}
    >
      <TodoMark done={done} />
    </button>
  );
}

/** An event on a row of days: a bar, or its time and title when it is short. */
export function EventBar({
  bar,
  columns,
  active,
  now,
  onCheck,
}: {
  bar: Bar;
  columns: string[];
  active: boolean;
  now: number;
  onCheck: (todo: Todo) => void;
}) {
  const { item, from, to, lane } = bar;
  const { content } = item;
  const over = runsOver(bar, columns);
  const shared = {
    className: "calendar-bar",
    "data-occurrence": item.key,
    "data-color": content.color,
    "data-active": active || undefined,
    "data-past": isPast(item, now) || undefined,
    title: eventLabel(item),
    style: { gridColumn: `${from + 1} / ${to + 2}`, gridRow: lane + 1 },
  };
  if (item.todo)
    return (
      <div {...shared} data-todo={item.todo.content.done ? "done" : "open"}>
        <TodoCheck todo={item.todo} onCheck={onCheck} />
        <button type="button" className="calendar-bar-title">
          {eventTitle(item)}
        </button>
      </div>
    );
  return (
    <button
      type="button"
      {...shared}
      data-timed={!isBar(content) || undefined}
      data-before={over.before || undefined}
      data-after={over.after || undefined}
    >
      <span className="calendar-bar-title">{eventTitle(item)}</span>
      {!content.allDay && content.day === columns[from] && (
        <time>{tiny(content.minute)}</time>
      )}
    </button>
  );
}
