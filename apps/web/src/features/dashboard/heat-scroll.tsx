import {
  useState,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  type SyntheticEvent,
} from "react";
import { AnchoredTooltip } from "@newfront/ui/components/tooltip";

function square(event: SyntheticEvent) {
  return event.target instanceof Element
    ? event.target.closest<HTMLElement>(".heat-cell")
    : null;
}
/** What the tooltip describes: a cell, or the part of it under the pointer. */
function described(event: SyntheticEvent) {
  const cell = square(event);
  return (
    (cell && (event.target as Element).closest<HTMLElement>("[data-tip]")) ??
    cell
  );
}
function navigate(event: KeyboardEvent<HTMLDivElement>) {
  const target = event.target;
  if (!(target instanceof HTMLElement) || !target.matches(".heat-cell")) return;
  const offsets: Record<string, [number, number]> = {
    ArrowLeft: [0, -1],
    ArrowRight: [0, 1],
    ArrowUp: [-1, 0],
    ArrowDown: [1, 0],
  };
  const offset = offsets[event.key];
  if (!offset) return;
  event.preventDefault();
  const td = target.closest("td")!;
  const tr = td.closest("tr")!;
  const row = tr.closest("table")!.rows[tr.rowIndex + offset[0]];
  row?.cells[td.cellIndex + offset[1]]
    ?.querySelector<HTMLElement>(".heat-cell")
    ?.focus();
}
/**
 * Scrolls a table of `.heat-cell` elements. They share one tooltip, which shows each
 * cell's aria-label or the `data-tip` of a part inside it, and one tab stop that the arrow keys move.
 */
export function HeatScroll({
  onSelect,
  quiet = false,
  children,
  ref,
}: {
  onSelect?: (cell: HTMLElement) => void;
  /** Hides the tooltip while something else is anchored to a cell. */
  quiet?: boolean;
  children: ReactNode;
  ref?: Ref<HTMLDivElement>;
}) {
  const [hovered, setHovered] = useState<HTMLElement | null>(null);
  return (
    <div
      ref={ref}
      className="heat-scroll"
      onKeyDown={navigate}
      onPointerOver={(e) => {
        if (e.pointerType === "mouse") setHovered(described(e));
      }}
      onPointerLeave={() => setHovered(null)}
      onFocus={(e) => {
        const cell = square(e);
        if (!cell) return;
        const current = e.currentTarget.querySelector<HTMLElement>(
          '.heat-cell[tabindex="0"]',
        );
        if (current) current.tabIndex = -1;
        cell.tabIndex = 0;
        if (cell.matches(":focus-visible")) setHovered(cell);
      }}
      onBlur={() => setHovered(null)}
      onClick={(e) => {
        const cell = square(e);
        if (!cell) return;
        setHovered(null);
        onSelect?.(cell);
      }}
    >
      {children}
      <AnchoredTooltip
        anchor={quiet ? null : hovered}
        label={hovered?.dataset.tip ?? hovered?.ariaLabel ?? ""}
        onClose={() => setHovered(null)}
      />
    </div>
  );
}
