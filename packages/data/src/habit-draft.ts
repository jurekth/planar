import {
  itemColors,
  maxCount,
  measured,
  minutesPerDay,
  type Activity,
  type ItemColor,
} from "@newfront/domain";
import { useState } from "react";
import { kindIcons } from "./activity-icon";

export const habitTypes: { value: Activity["kind"]; label: string }[] = [
  { value: "answer", label: "Yes / No" },
  { value: "time", label: "Time" },
  { value: "count", label: "Amount" },
  { value: "rating", label: "Rating" },
];
/** Keeps a new habit apart from the others. */
const leastUsed = (items: Activity[]) => {
  const uses = (color: ItemColor) =>
    items.filter((item) => item.color === color).length;
  return itemColors.toSorted((a, b) => uses(a) - uses(b))[0]!;
};

/** What the form for one habit holds. */
export function useHabitDraft(
  /** Null for a new habit. */
  item: Activity | null,
  /** Every habit there is. */
  items: Activity[],
) {
  const [id] = useState(() => item?.id ?? crypto.randomUUID());
  const [kind, setKind] = useState<Activity["kind"]>(item?.kind ?? "answer");
  const [name, setName] = useState(item?.name ?? "");
  /** Follows the type until one is chosen. */
  const [icon, setIcon] = useState(item?.icon);
  const [color, setColor] = useState(() => item?.color ?? leastUsed(items));
  const [unit, setUnit] = useState(item?.unit ?? "");
  const [full, setFull] = useState<number | undefined>(item?.full ?? 60);
  const time = kind === "time";
  const draft: Activity = {
    id,
    name: name.trim(),
    icon: icon ?? kindIcons[kind],
    color,
    kind,
    full: measured(kind) ? (full ?? null) : null,
    unit: kind === "count" ? unit.trim() || null : null,
    archived: false,
  };
  return {
    draft,
    ready: !!draft.name && !(measured(kind) && !full),
    name,
    setName,
    setIcon,
    setColor,
    setKind(value: Activity["kind"]) {
      setKind(value);
      setFull(value === "time" ? 60 : 5);
    },
    unit,
    setUnit,
    /** The amount in full color. */
    full: {
      value: full,
      onChange: setFull,
      time,
      max: time ? minutesPerDay : maxCount,
      // A new duration starts with an hour, which suits most.
      shown: item ? measured(kind) : kind === "count",
    },
  };
}
