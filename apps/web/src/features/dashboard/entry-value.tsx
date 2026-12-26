import {
  display,
  level,
  measured,
  quantity,
  roundAmount,
} from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import { amountsFor, type Cell } from "@newfront/data/activity";
import { ratingFaces } from "@newfront/data/activity-icon";
import { FigureInput } from "@/components/amount";

/** Sets an entry's value the way its kind is easiest to give. */
export function EntryValue({
  cell,
  value,
  onChange,
  onPick,
  recent,
  changed,
}: {
  cell: Cell;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  /** A rating or a common amount, which saves at once. */
  onPick: (value: number) => void;
  /** The latest earlier amount. */
  recent?: number;
  /** Whether the value differs from the saved one. */
  changed: boolean;
}) {
  const { item, day } = cell;
  if (!measured(item.kind)) {
    const Face = ratingFaces[item.id];
    return (
      <div className="choices" role="group" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            className="activity-dot choice"
            data-level={n === value ? level(item, n) : 0}
            aria-pressed={n === value}
            aria-label={display(item, n)}
            onClick={() => onPick(n)}
          >
            {Face ? <Face level={n} size={20} /> : n}
          </button>
        ))}
      </div>
    );
  }
  const time = item.kind === "time";
  const saved = day.values[item.id] ?? 0;
  const { max, amounts } = amountsFor(cell, recent);
  if (max === 0)
    return (
      <p>All 24 hours are logged. Shorten another duration to free up time.</p>
    );
  return (
    <>
      <div className="entry-amount">
        <label>
          <FigureInput
            label={time ? "Duration" : "Amount"}
            value={value}
            onChange={(n) => onChange(n === undefined ? n : roundAmount(n))}
            time={time}
            max={max}
            placeholder={time ? "0m" : "0"}
          />
          {item.unit}
        </label>
        <Button type="submit" size="sm" disabled={!changed}>
          Save
        </Button>
      </div>
      <div className="entry-common">
        {amounts.map((n) => (
          <Button
            key={n}
            size="xs"
            variant="secondary"
            aria-label={`Add ${quantity(item, n)}`}
            disabled={saved + n > max}
            onClick={() => onPick(roundAmount(saved + n))}
          >
            +{time ? quantity(item, n) : n.toLocaleString("en-US")}
          </Button>
        ))}
      </div>
    </>
  );
}
