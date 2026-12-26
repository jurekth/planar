import { useState } from "react";
import { Segmented } from "@newfront/ui/components/segmented";
import { dayDate } from "@newfront/data/days";
import { mean } from "@newfront/data/statistics";
import type { HeroProps } from "./landing-page";
import { sampleYear } from "./sample";
import "./concept.css";
import "./flat-hero.css";

/** Square meters for an hour, which makes a day as large as a family home. */
const perHour = 4;
type Kind = "workday" | "weekend";
/** Rooms by wing, with the hours spent in each. The bedroom comes from the sample. */
const wings: {
  name: string;
  note: string;
  workday: number;
  weekend: number;
}[][] = [
  [
    { name: "Office", note: "shared with everyone", workday: 8, weekend: 0 },
    { name: "Garden", note: "south-facing", workday: 0, weekend: 3.4 },
  ],
  [
    { name: "Kitchen", note: "eat-in", workday: 1.8, weekend: 3 },
    { name: "Sofa", note: "with a phone", workday: 2.4, weekend: 4.4 },
  ],
  [
    { name: "Hallway", note: "the commute", workday: 1.4, weekend: 0.7 },
    { name: "Gym", note: "barely used", workday: 0.8, weekend: 1.2 },
    { name: "Library", note: "one armchair", workday: 0.6, weekend: 0.9 },
  ],
];

/** A day as a flat, where each room is as large as the time spent in it. */
export function FlatHero({ today, children }: HeroProps) {
  const [asleep] = useState(() => {
    const year = sampleYear(today);
    const weekend = (day: string) => [0, 6].includes(dayDate(day).getDay());
    const hours = (kind: boolean) =>
      mean(
        year
          .filter(({ day }) => weekend(day) === kind)
          .map(({ asleep }) => asleep),
      ) / 60;
    return { workday: hours(false), weekend: hours(true) };
  });
  const [kind, setKind] = useState<Kind>("workday");
  const known = wings.flat().reduce((sum, room) => sum + room[kind], 0);
  const plan = [
    [{ name: "Bedroom", note: "never seen in daylight", ...asleep }],
    ...wings,
    // What is left of the day, so that the flat always has all of it.
    [
      {
        name: "Storage",
        note: "no idea",
        workday: 24 - asleep.workday - known,
        weekend: 24 - asleep.weekend - known,
      },
    ],
  ];
  return (
    <div className="hero-top">
      <div className="landing-claim">
        <h1>You live in a very big bedroom</h1>
        <div>
          <p>
            If an hour were {perHour} square meters, your day would be a flat of{" "}
            {24 * perHour}. See which rooms you really use.
          </p>
          <div className="landing-actions">
            {children}
            <Segmented
              aria-label="Kind of day"
              options={[
                { value: "workday", label: "Workday" },
                { value: "weekend", label: "Weekend" },
              ]}
              value={kind}
              onValueChange={setKind}
            />
          </div>
        </div>
      </div>
      <div className="flat" data-solid="" data-color="blue">
        {plan.map((wing, i) => (
          <div
            key={i}
            style={{
              flexGrow: wing.reduce((sum, room) => sum + room[kind], 0),
            }}
          >
            {wing.map((room) => (
              <section
                key={room.name}
                style={{ flexGrow: room[kind] }}
                aria-hidden={room[kind] === 0}
                data-empty={room[kind] === 0 ? "" : undefined}
              >
                <h2>{room.name}</h2>
                <p>{room.note}</p>
                <b>{Math.round(room[kind] * perHour)} m²</b>
              </section>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
