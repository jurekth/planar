import { inOrder, type Cell, type Day } from "./activity";
import { dayDate, daysThrough } from "./days";
import { client, orpc, platform } from "./orpc";
import { useProductWorkspace } from "./workspace";
import {
  display,
  maxActivities,
  reviseAll,
  timeTotal,
  withEntry,
  type Activity,
  type Change,
} from "@newfront/domain";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useDisplayPreference } from "./display-preference";

type Entry = Parameters<typeof client.tracker.setEntry>[0];

/** The habits' latest days shown side by side. */
export const listDays = 28;

/** Why the changes don't fit the habits there are. */
function refusal(definitions: Activity[], changes: Change[]) {
  const names = changes.map(({ next }) => next?.name.toLowerCase());
  const taken = definitions.find(
    ({ id, name }) =>
      names.includes(name.toLowerCase()) &&
      !changes.some(({ next }) => next?.id === id),
  );
  return !taken
    ? `Track up to ${maxActivities} habits. Archive one first.`
    : taken.archived
      ? `${taken.name} is archived. Restore it or choose another name.`
      : "Choose a different name.";
}

/** The habits and their last `span` days through one day, with the ways to change them. */
export function useTracker(through: string, span: number) {
  const { workspaceId } = useProductWorkspace();
  const [order, setOrder] = useDisplayPreference("activity-order");
  const cache = useQueryClient();
  const input = { workspaceId, through, days: span };
  const query = useQuery(
    orpc.tracker.list.queryOptions({
      input,
      placeholderData: keepPreviousData,
    }),
  );
  const refresh = () =>
    cache.invalidateQueries({ queryKey: orpc.tracker.list.key() });

  const shown = orpc.tracker.list.queryKey({ input });
  const show = (entry: Entry, value: number | null) =>
    cache.setQueryData(
      shown,
      (history) =>
        history && { ...history, rows: withEntry(history.rows, entry, value) },
    );
  const [entryProblem, setEntryProblem] = useState<string | null>(null);
  // Entries show at once and save one after another, so that quick taps all count.
  const entries = useMutation(
    orpc.tracker.setEntry.mutationOptions({
      mutationKey: orpc.tracker.setEntry.key(),
      networkMode: "always",
      scope: { id: "habit-entries" },
      onMutate: async (entry) => {
        await cache.cancelQueries({ queryKey: shown });
        show(entry, entry.value);
      },
      onError: (error, entry) => {
        show(entry, entry.previous);
        setEntryProblem(
          "code" in error && error.code === "CONFLICT"
            ? "This entry changed elsewhere. Check it and try again."
            : "Couldn’t save. Check your connection and try again.",
        );
      },
      // An earlier refetch would briefly take back the entries still waiting.
      onSettled: () => {
        if (
          cache.isMutating({ mutationKey: orpc.tracker.setEntry.key() }) === 1
        )
          void refresh();
      },
    }),
  );
  const configure = useMutation(
    orpc.tracker.configure.mutationOptions({
      networkMode: "always",
      onSuccess: refresh,
      onError: () => void refresh(),
    }),
  );

  const definitions = query.data?.items ?? [];
  const ordered = inOrder(definitions, order);
  /** Newest first. Goals can reach back years, so they are kept between renders. */
  const days = useMemo(() => {
    const items = query.data?.items ?? [];
    const rows = new Map(query.data?.rows.map((row) => [row.day, row.totals]));
    return daysThrough(through, span)
      .toReversed()
      .map((key): Day => {
        const values = rows.get(key) ?? {};
        return {
          date: dayDate(key),
          key,
          values,
          total: timeTotal(items, values),
        };
      });
  }, [query.data, through, span]);

  return {
    query,
    days,
    items: ordered.filter((item) => !item.archived),
    archived: ordered.filter((item) => item.archived),
    /** Earliest recorded day. */
    first: query.data?.first ?? null,
    entryProblem,
    /** Offers to undo amounts. An answer or rating is as quick to tap again. */
    saveEntry({ day, item }: Cell, value: number | null, undo = true) {
      const previous = day.values[item.id] ?? null;
      if (previous === value) return;
      const entry = { workspaceId, day: day.key, id: item.id };
      setEntryProblem(null);
      entries.mutateAsync({ ...entry, previous, value }).then(
        () => {
          if (undo)
            platform.undoable(
              `${item.name} · ${display(item, value ?? undefined)}`,
              () =>
                entries.mutate({ ...entry, previous: value, value: previous }),
            );
        },
        // onError reports it.
        () => undefined,
      );
    },
    move(id: string, target: string) {
      const ids = ordered.map((item) => item.id);
      const from = ids.indexOf(id as Activity["id"]);
      const to = ids.indexOf(target as Activity["id"]);
      if (from < 0 || to < 0 || from === to) return;
      ids.splice(to, 0, ...ids.splice(from, 1));
      setOrder(ids.join(","));
    },
    configuring: configure.isPending,
    configureProblem: configure.isError
      ? "code" in configure.error
        ? configure.error.code === "IN_USE"
          ? "This habit has entries. Archive it instead."
          : configure.error.code === "TIMING"
            ? "Stop this habit’s timer first."
            : "Couldn’t save. Check the latest values and try again."
        : "Couldn’t save. Check your connection and try again."
      : null,
    resetConfigure: configure.reset,
    /** Returns why the changes can't be made, or null once they are being saved. */
    saveChanges(changes: Change[], onSaved?: () => void) {
      if (!reviseAll(definitions, changes))
        return refusal(definitions, changes);
      configure.mutate({ workspaceId, changes }, { onSuccess: onSaved });
      return null;
    },
  };
}
export type Tracker = ReturnType<typeof useTracker>;
