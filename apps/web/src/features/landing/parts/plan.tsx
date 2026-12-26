import { useState } from "react";
import { clock } from "@newfront/data/vitals";
import { Tick, Letter, Ring, Word } from "../letter";
import { sampleDashboard } from "../sample";
import { Part } from "./part";

/** What is on today in order, events between todos to check off. */
export function PlanPart({
  today,
  showProgress = false,
}: {
  today: string;
  showProgress?: boolean;
}) {
  const [{ events, todos }] = useState(() => {
    const { events, todos } = sampleDashboard(today);
    return {
      events: events.filter(({ content }) => content.day === today),
      todos: todos.filter(({ content }) => content.due === today),
    };
  });
  const [done, setDone] = useState<string[]>([]);
  return (
    <Part
      id="plan"
      label="Calendar and todos"
      title={
        <>
          Calendar and{" "}
          <Word>
            t
            <Letter form="o" color="blue">
              <Tick />
            </Letter>
            d
            <Letter form="o" color="blue">
              <Ring share={1} />
            </Letter>
            s
          </Word>
        </>
      }
      text="A todo stands beside your events on the day it is due. Check one off here."
      className="part-plan"
    >
      <ul>
        {events.map(({ id, content: { title, minute, color } }, i) => {
          const due = todos[i];
          return [
            <li key={id} data-color={color}>
              <i />
              {title}
              <time>{clock(minute)}</time>
            </li>,
            due && (
              <li key={due.id} data-color="blue">
                <label>
                  <input
                    type="checkbox"
                    checked={done.includes(due.id)}
                    onChange={() =>
                      setDone((ids) =>
                        ids.includes(due.id)
                          ? ids.filter((id) => id !== due.id)
                          : [...ids, due.id],
                      )
                    }
                  />
                  <svg viewBox="0 0 100 100" aria-hidden="true">
                    <circle cx={50} cy={50} r={50} />
                    <path d="M29,52 L44,67 L72,36" pathLength={100} />
                  </svg>
                  <span>{due.content.title}</span>
                </label>
              </li>
            ),
          ];
        })}
      </ul>
      {showProgress && (
        <p className="demo-progress" aria-live="polite">
          {done.length} of {todos.length} todos done
        </p>
      )}
    </Part>
  );
}
