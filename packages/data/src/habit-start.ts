import {
  maxActivities,
  reviseAll,
  suggestionsFor,
  type Activity,
  type Change,
} from "@newfront/domain";
import { useState } from "react";
import { useHealth } from "./health";

export const kindHints = {
  time: "Time",
  count: "Count",
  answer: "Yes / No",
  rating: "1–5",
};

/** First use: suggested and own activities, of which some are chosen. */
export function useHabitStart() {
  const health = useHealth();
  const [added, setAdded] = useState<Activity[]>([]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const options = [
    ...suggestionsFor(health.data?.connection?.provider === "google"),
    ...added,
  ];
  return {
    options,
    chosen,
    toggle: (id: string) =>
      setChosen((ids) =>
        ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id],
      ),
    /** What starting with the chosen ones saves. */
    changes: options
      .filter(({ id }) => chosen.includes(id))
      .map((next): Change => ({ previous: null, next })),
    full: options.length >= maxActivities,
    /** The form for one's own, while it is open. */
    adding: adding && {
      items: options,
      item: null,
      pending: false,
      error: problem,
      onClose: () => setAdding(false),
      onSave(change: Change) {
        if (!change.next || !reviseAll(options, [change]))
          return setProblem("Choose a different activity name.");
        const { next } = change;
        setAdded((items) => [...items, next]);
        setChosen((ids) => [...ids, next.id]);
        setAdding(false);
      },
    },
    add() {
      setProblem(null);
      setAdding(true);
    },
  };
}
