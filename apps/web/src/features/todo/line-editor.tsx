import { useRef, type ReactNode } from "react";
import { useLines, type Line, type LineList } from "@newfront/data/lines";
import { Button, IconButton } from "@newfront/ui/components/button";
import { CloseIcon, PlusIcon, TrashIcon } from "@newfront/ui/components/icons";

/** A list to type into: Enter starts the next line and Backspace removes a blank one. */
export function LineEditor<T extends Line>({
  maxLength,
  isDone,
  before,
  after,
  ...list
}: LineList<T> & {
  maxLength: number;
  isDone?: (line: T) => boolean;
  /** Controls on either side of a line's title. */
  before?: (line: T, update: (part: Partial<T>) => void) => ReactNode;
  after?: (line: T, update: (part: Partial<T>) => void) => ReactNode;
}) {
  const { noun, lines } = list;
  const { name, added, full, insert, update, remove } = useLines(list);
  const adder = useRef<HTMLButtonElement>(null);
  return (
    <div className="line-editor" role="group" aria-label={`${name}s`}>
      {lines.length > 0 && (
        <ul>
          {lines.map((line, index) => {
            const { id, title } = line;
            const change = (part: Partial<T>) => update(id, part);
            return (
              <li key={id} data-done={isDone?.(line) ? "" : undefined}>
                {before?.(line, change)}
                <input
                  data-line=""
                  aria-label={`${name} ${index + 1}`}
                  placeholder={name}
                  maxLength={maxLength}
                  autoFocus={id === added}
                  value={title}
                  onChange={(event) =>
                    change({ title: event.target.value } as Partial<T>)
                  }
                  onKeyDown={(event) => {
                    if (event.nativeEvent.isComposing) return;
                    if (
                      event.key === "Enter" &&
                      !event.ctrlKey &&
                      !event.metaKey
                    ) {
                      // Enter would otherwise save the whole dialog.
                      event.preventDefault();
                      if (title.trim()) insert(index + 1);
                    } else if (event.key === "Backspace" && !title) {
                      event.preventDefault();
                      const above =
                        event.currentTarget.closest(
                          "li",
                        )!.previousElementSibling;
                      (
                        above?.querySelector<HTMLInputElement>(
                          "input[data-line]",
                        ) ?? adder.current
                      )?.focus();
                      remove(id);
                    }
                  }}
                />
                {after?.(line, change)}
                <IconButton
                  label={`Remove ${title || noun}`}
                  onClick={() => {
                    adder.current?.focus();
                    remove(id);
                  }}
                >
                  {/* A cross would read as clearing the control before it. */}
                  {after ? <TrashIcon size={14} /> : <CloseIcon size={14} />}
                </IconButton>
              </li>
            );
          })}
        </ul>
      )}
      <Button
        ref={adder}
        size="sm"
        variant="ghost"
        disabled={full}
        onClick={() => insert(lines.length)}
      >
        <PlusIcon size={14} />
        Add {noun}
      </Button>
    </div>
  );
}
