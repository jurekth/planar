import { useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { z } from "zod";
import { todayKey } from "@newfront/data/days";

/** The day a screen is on, kept in its address so that others can link to it. */
export type DaySearch = { day?: string };
const calendarDay = z.iso
  .date()
  .refine((day) => day >= "1900-01-01" && day < "2200-01-01");
export function daySearch(search: Record<string, unknown>): DaySearch {
  const { data } = calendarDay.safeParse(search.day);
  return data ? { day: data } : {};
}
/** The day in the address, or the day the screen was opened. */
export function useDay({ ahead = false } = {}) {
  const linked = useSearch({ strict: false, select: ({ day }) => day });
  const navigate = useNavigate();
  // Stays put past midnight, so nothing being written moves to another day.
  const [opened] = useState(todayKey);
  const day = linked && (ahead || linked <= todayKey()) ? linked : opened;
  /** Back leaves the screen rather than stepping through its days. */
  const setDay = (next: string) =>
    void navigate({
      to: ".",
      search: (search) => ({
        ...search,
        day: next === opened ? undefined : next,
      }),
      replace: true,
    });
  return [day, setDay] as const;
}
