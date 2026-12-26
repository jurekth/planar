import type { Activity } from "@newfront/domain";
import { display, level } from "@newfront/domain";
import { useRef, useState, type ReactNode, type Ref } from "react";
import { Button } from "@newfront/ui/components/button";
import { Popover } from "@newfront/ui/components/primitives";
import { settle, type Cell, type Day } from "@newfront/data/activity";
import { fullDate, shortDate } from "@newfront/data/days";
import { EntryValue } from "./entry-value";
import { HeatScroll } from "./heat-scroll";

/** The square being edited in place. */
export type SquareEditor = {
  cell: Cell | null;
  open: (cell: Cell | null) => void;
  save: (cell: Cell, value: number | null) => void;
  /** The latest earlier amount. */
  recent: (cell: Cell) => number | undefined;
};

/** Names a square in the DOM, so that one handler can serve them all. */
const cellKey = ({ day, item }: Cell) => day.key + "/" + item.id;

/** One habit on one day. */
export function Square({
  day,
  item,
  first = false,
}: Cell & {
  /** Whether it starts in the tab order. Arrow keys reach the rest. */
  first?: boolean;
}) {
  const value = day.values[item.id];
  return (
    <button
      className="heat-cell"
      data-cell={cellKey({ day, item })}
      aria-label={[
        fullDate.format(day.date),
        item.name,
        display(item, value),
      ].join(" · ")}
      tabIndex={first ? 0 : -1}
    >
      <span className="activity-dot" data-level={level(item, value)} />
    </button>
  );
}

/**
 * Hover, focus and tap for every square inside. A long history has thousands of
 * squares, so they stay plain buttons and share one tooltip and one popover.
 */
export function CellPopups({
  days,
  items,
  editor,
  children,
  ref,
}: {
  /** What the squares inside stand for. */
  days: Day[];
  items: Activity[];
  editor: SquareEditor;
  children: ReactNode;
  ref?: Ref<HTMLDivElement>;
}) {
  const popup = useRef<HTMLDivElement>(null);
  const anchor = useRef<HTMLElement>(null);
  // Keeps the content in place while the popover fades out.
  const [shown, setShown] = useState(editor.cell);
  if (editor.cell && editor.cell !== shown) setShown(editor.cell);
  function find(key: string) {
    for (const day of days)
      for (const item of items)
        if (cellKey({ day, item }) === key) return { day, item };
    return null;
  }
  return (
    <HeatScroll
      ref={ref}
      quiet={!!editor.cell}
      onSelect={(square) => {
        anchor.current = square;
        const cell = find(square.dataset.cell!);
        if (cell?.item.kind !== "answer") editor.open(cell);
        else editor.save(cell, cell.day.values[cell.item.id] ? null : 1);
      }}
    >
      {children}
      <Popover.Root
        open={!!editor.cell}
        onOpenChange={(open) => {
          if (!open) editor.open(null);
        }}
      >
        <Popover.Portal>
          <Popover.Positioner
            anchor={anchor}
            sideOffset={6}
            collisionPadding={12}
          >
            <Popover.Popup
              ref={popup}
              className="entry-popover"
              finalFocus={anchor}
              // An amount can be typed at once, unless a keyboard would cover a phone.
              initialFocus={() =>
                popup.current?.querySelector<HTMLElement>(
                  matchMedia("(pointer: fine)").matches
                    ? '.figure-input, .choice[aria-pressed="true"]'
                    : '.choice[aria-pressed="true"]',
                ) ??
                popup.current?.querySelector<HTMLElement>(".choice") ??
                popup.current
              }
            >
              {shown && (
                <EntryPanel
                  key={shown.day.key + shown.item.id}
                  editor={editor}
                  cell={shown}
                />
              )}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </HeatScroll>
  );
}

/** Ratings and common amounts save at once. Typed amounts are saved with Enter. */
function EntryPanel({ editor, cell }: { editor: SquareEditor; cell: Cell }) {
  const { day, item } = cell;
  const saved = day.values[item.id];
  const [draft, setDraft] = useState(saved);
  const save = (value: number | null) => editor.save(cell, value);
  const changed = draft !== undefined && settle(draft) !== (saved ?? null);
  return (
    <form
      className="entry"
      data-color={item.color}
      onSubmit={(e) => {
        e.preventDefault();
        if (changed) save(settle(draft));
      }}
    >
      <header>
        <Popover.Title>{item.name}</Popover.Title>
        <span>{shortDate.format(day.date)}</span>
      </header>
      <EntryValue
        cell={cell}
        value={draft}
        recent={editor.recent(cell)}
        changed={changed}
        onChange={setDraft}
        onPick={save}
      />
      {saved !== undefined && (
        <Button size="xs" variant="ghost" onClick={() => save(null)}>
          Clear
        </Button>
      )}
    </form>
  );
}
