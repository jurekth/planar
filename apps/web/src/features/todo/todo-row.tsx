import {
  placeName,
  type placeOf,
  type Todo,
  type TodoContent,
} from "@newfront/domain";
import { Checkbox } from "@newfront/ui/components/checkbox";
import { FileIcon, RepeatIcon } from "@newfront/ui/components/icons";
import { dayLabel, todayKey } from "@newfront/data/days";
import { repeatLabels } from "@newfront/data/events";
import { urgencyLabels } from "@newfront/data/todo-sorting";
import { UrgencyMark } from "./urgency-select";
import "./todo.css";

export function TodoRow({
  todo: { content },
  day,
  place,
  onChange,
  onOpen,
}: {
  todo: Todo;
  /** The day to show beside it. */
  day: string | null;
  /** The project to name under it. */
  place: ReturnType<typeof placeOf>;
  onChange: (part: Partial<TodoContent>) => void;
  onOpen: () => void;
}) {
  const { title, notes, subtodos, repeat } = content;
  const urgency = content.done ? null : content.urgency;
  return (
    <li>
      <div className="todo-row" data-done={content.done ? "" : undefined}>
        <label className="todo-check">
          <Checkbox
            aria-label={`Complete ${title}`}
            checked={!!content.done}
            onCheckedChange={(checked) =>
              onChange({ done: checked ? todayKey() : null })
            }
          />
        </label>
        <button
          type="button"
          aria-label={[
            `Edit ${title}`,
            ...(urgency ? [urgencyLabels[urgency]] : []),
            ...(place ? [placeName(place)] : []),
          ].join(", ")}
          onClick={onOpen}
        >
          <span className="todo-name">
            <span className="todo-title">{title}</span>
            {urgency && <UrgencyMark urgency={urgency} />}
            {notes && <FileIcon size={14} aria-label="Has notes" />}
            {repeat && !content.done && (
              <RepeatIcon size={14} aria-label={repeatLabels[repeat.every]} />
            )}
          </span>
          {place && <small>{placeName(place)}</small>}
          {day && <time dateTime={day}>{dayLabel(day)}</time>}
        </button>
      </div>
      {subtodos.length > 0 && (
        <ul className="subtodos" aria-label={`Subtodos of ${title}`}>
          {subtodos.map((part) => (
            <li key={part.id}>
              <label
                className="todo-row subtodo"
                data-done={part.done ? "" : undefined}
              >
                <Checkbox
                  checked={part.done}
                  onCheckedChange={(done) =>
                    onChange({
                      subtodos: subtodos.map((other) =>
                        other.id === part.id ? { ...other, done } : other,
                      ),
                    })
                  }
                />
                <span>{part.title}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
