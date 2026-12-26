import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { historyDays } from "@newfront/domain";
import { todayKey } from "./days";
import { useHealth } from "./health";
import { orpc } from "./orpc";
import { together } from "./queries";
import { useRecords } from "./records";
import type { Sources } from "./review-week";
import { useTodos } from "./todos";
import { useProductWorkspace } from "./workspace";

/** Everything a week is looked back on with, once all of it is loaded. */
export function useReviewSources() {
  const { workspaceId } = useProductWorkspace();
  const health = useHealth();
  const records = useRecords();
  const todos = useTodos();
  const tracker = useQuery(
    orpc.tracker.list.queryOptions({
      input: { workspaceId, through: todayKey(), days: historyDays },
    }),
  );
  const data = useMemo(
    (): Sources | undefined =>
      health.data && records.data && todos.data && tracker.data
        ? {
            readings: health.data.readings,
            records: records.data,
            todos: todos.data,
            activities: tracker.data.items.filter((item) => !item.archived),
            rows: tracker.data.rows,
          }
        : undefined,
    [health.data, records.data, todos.data, tracker.data],
  );
  return {
    ...together(health, records, todos, tracker),
    data,
  };
}
