import {
  addMonths,
  dateKey,
  monthDays,
  moveDay,
  moveMonths,
} from "@newfront/domain";
import { dayDate, fullDate } from "./days";

const pickedDay = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});
const monthName = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
});
const shortMonth = new Intl.DateTimeFormat("en-US", { month: "short" });

const yearsShown = 12;
const firstYear = (day: string) => {
  const year = Number(day.slice(0, 4));
  return year - (year % yearsShown);
};
/**
 * Each grid stands for its cells by a day inside them. `length` is how much of
 * that day, YYYY-MM-DD, tells one cell from another.
 */
const grids = {
  day: {
    length: 10,
    columns: 7,
    page: "month",
    title: (at: string) => monthName.format(dayDate(at)),
    cells: monthDays,
    label: (cell: string) => String(Number(cell.slice(8))),
    name: (cell: string) => fullDate.format(dayDate(cell)),
    move: moveDay,
    turn: moveMonths,
    wider: "month",
  },
  month: {
    length: 7,
    columns: 3,
    page: "year",
    title: (at: string) => at.slice(0, 4),
    cells: (at: string) =>
      Array.from({ length: 12 }, (_, i) =>
        addMonths(at.slice(0, 4) + "-01-01", i),
      ),
    label: (cell: string) => shortMonth.format(dayDate(cell)),
    name: (cell: string) => monthName.format(dayDate(cell)),
    move: moveMonths,
    turn: (at: string, by: number) => moveMonths(at, by * 12),
    wider: "year",
  },
  year: {
    length: 4,
    columns: 3,
    page: "years",
    title: (at: string) =>
      `${firstYear(at)} – ${firstYear(at) + yearsShown - 1}`,
    cells: (at: string) =>
      Array.from(
        { length: yearsShown },
        (_, i) => `${firstYear(at) + i}-01-01`,
      ),
    label: (cell: string) => cell.slice(0, 4),
    name: (cell: string) => cell.slice(0, 4),
    move: (at: string, by: number) => moveMonths(at, by * 12),
    turn: (at: string, by: number) => moveMonths(at, by * 12 * yearsShown),
    wider: null,
  },
} as const;
export type Unit = keyof typeof grids;

const monthOnly = new Intl.DateTimeFormat("en-US", { month: "long" });
const dayOfMonth = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
});
const shortDayOfMonth = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
});
/** Stands in for a year that isn't known. A leap year, so February 29 exists. */
export const unknownYear = 2000;
/** The grids without a year, and so without weekdays. */
const yearlessGrids = {
  ...grids,
  day: {
    ...grids.day,
    title: (at: string) => monthOnly.format(dayDate(at)),
    cells: (at: string) => monthDays(at).filter((day) => !outside(day, at)),
    name: (cell: string) => dayOfMonth.format(dayDate(cell)),
  },
  month: {
    ...grids.month,
    title: () => "Month",
    name: (cell: string) => monthOnly.format(dayDate(cell)),
    wider: null,
  },
};
/** Whether a day fills up the first or last week of another month's page. */
export const outside = (day: string, page: string) =>
  day.slice(0, 7) !== page.slice(0, 7);

/** How a picked day is written out, and shown where there is little room. */
export const dayFormats = (yearless = false) =>
  yearless
    ? ([dayOfMonth, shortDayOfMonth] as const)
    : ([fullDate, pickedDay] as const);

export type DateRange = {
  /** The first and last day that can be picked. */
  min?: string;
  max?: string;
  /** Leaves the year out. Days are then given and picked in `unknownYear`. */
  yearless?: boolean;
};

/** What a date picker offers within a range of days. */
export function datePages({
  yearless = false,
  min = yearless ? `${unknownYear}-01-01` : "1900-01-01",
  max = yearless ? `${unknownYear}-12-31` : "2199-12-31",
}: DateRange) {
  const date = dateKey(new Date());
  return {
    clamp: (day: string) => (day < min ? min : day > max ? max : day),
    today: yearless ? unknownYear + date.slice(4) : date,
    /** The page with the day `at`, which its cells and buttons are about. */
    page(shown: Unit, at: string) {
      const grid = (yearless ? yearlessGrids : grids)[shown];
      return {
        grid,
        /** Whether two days fall into the same cell. */
        same: (a: string, b: string) =>
          a.slice(0, grid.length) === b.slice(0, grid.length),
        canTurn: (by: 1 | -1) => {
          const next = grid.turn(at, by);
          const cells = grid
            .cells(next)
            .filter((day) => shown !== "day" || !outside(day, next));
          return by < 0
            ? cells.at(-1)!.slice(0, grid.length) >= min.slice(0, grid.length)
            : cells[0]!.slice(0, grid.length) <= max.slice(0, grid.length);
        },
      };
    },
  };
}
