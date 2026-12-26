import { unknownYear } from "./date-grids";
import { todayKey } from "./days";
import { orpc } from "./orpc";
import { useProductWorkspace } from "./workspace";
import type { Birthday, Person, PersonContent } from "@newfront/domain";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

const byName = (people: Person[]) =>
  people.toSorted((a, b) => a.content.name.localeCompare(b.content.name));
/** Everyone, by name. */
export function usePeople() {
  const { workspaceId } = useProductWorkspace();
  return useQuery(
    orpc.people.list.queryOptions({ input: { workspaceId }, select: byName }),
  );
}
/** Writes one person and shows the result without loading them all again. */
export function useSavePerson(onSaved: () => void) {
  const { workspaceId } = useProductWorkspace();
  const cache = useQueryClient();
  const queryKey = orpc.people.list.queryKey({ input: { workspaceId } });
  const save = useMutation(
    orpc.people.save.mutationOptions({
      networkMode: "always",
      onSuccess: (_, { id, version, next }) => {
        cache.setQueryData(queryKey, (people) => {
          const others = people?.filter((person) => person.id !== id);
          return next && others
            ? [...others, { id, version, content: next }]
            : others;
        });
        onSaved();
      },
      onError: () => cache.invalidateQueries({ queryKey }),
    }),
  );
  return {
    /** Replaces a person, adds one when `previous` is null, or deletes it for a null `next`. */
    write: (id: string, previous: Person | null, next: PersonContent | null) =>
      save.mutate({
        workspaceId,
        id,
        previous: previous?.version ?? null,
        version: crypto.randomUUID(),
        next,
      }),
    pending: save.isPending,
    error: !save.isError
      ? null
      : "code" in save.error && save.error.code === "CONFLICT"
        ? save.error.message
        : "Couldn’t save. Check your connection and try again.",
    reset: save.reset,
  };
}

const withYear = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});
const withoutYear = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
});
/** A birthday, with its year if known. */
export const birthdayLabel = ({ year, month, day }: Birthday) =>
  (year === null ? withoutYear : withYear).format(
    // A leap year stands in for an unknown one, so February 29 exists.
    new Date(year ?? 2000, month - 1, day),
  );

/** Whether a person's details hold every word searched for. */
export function matchesPerson({ content }: Person, query: string) {
  const { name, birthday, phone, email, notes } = content;
  const text = [name, birthday && birthdayLabel(birthday), phone, email, notes]
    .join(" ")
    .toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
}
/** Calls the number itself, without punctuation, labels or an extension. */
export const phoneLink = (phone: string) =>
  "tel:" + (/[+\d][\d\s()./-]*/.exec(phone)?.[0] ?? "").replace(/[^\d+]/g, "");
export const emailLink = (email: string) => "mailto:" + email;
export function initials(name: string) {
  const words = name.split(/\s+/);
  const letters = words.length > 1 ? [words[0]!, words.at(-1)!] : words;
  return letters
    .map((word) => [...word][0])
    .join("")
    .toUpperCase();
}

/** The day is YYYY-MM-DD, in `unknownYear` where the year isn't known. */
type BirthdayDraft = { day: string | null; yearKnown: boolean };
const draftOf = (saved: Birthday | null | undefined): BirthdayDraft => ({
  day: saved
    ? [saved.year ?? unknownYear, saved.month, saved.day]
        .map((part) => String(part).padStart(2, "0"))
        .join("-")
    : null,
  yearKnown: !saved || saved.year !== null,
});
function readBirthday({ day, yearKnown }: BirthdayDraft): Birthday | null {
  if (!day) return null;
  const [year, month, date] = day.split("-").map(Number);
  return { year: yearKnown ? year! : null, month: month!, day: date! };
}
/** A birthday being picked, with or without its year. */
export function useBirthdayDraft(saved: Birthday | null | undefined) {
  const [draft, setDraft] = useState(() => draftOf(saved));
  /** The birthday before its year was marked unknown, or the other way around. */
  const [other, setOther] = useState<BirthdayDraft | null>(null);
  function pick(day: string | null) {
    setOther(null);
    setDraft({ ...draft, day });
  }
  return {
    birthday: readBirthday(draft),
    yearKnown: draft.yearKnown,
    toggleYear() {
      const yearKnown = !draft.yearKnown;
      setOther(draft);
      setDraft({
        yearKnown,
        day: yearKnown
          ? // The day comes back with its year, if it had one.
            (other?.day ?? null)
          : draft.day
            ? unknownYear + draft.day.slice(4)
            : (other?.day ?? null),
      });
    },
    /** What the date picker takes. */
    picker: {
      ...(draft.yearKnown
        ? { max: todayKey(), startWith: "year" as const }
        : { yearless: true, startWith: "month" as const }),
      value: draft.day,
      onChange: pick,
      onClear: () => pick(null),
    },
  };
}
