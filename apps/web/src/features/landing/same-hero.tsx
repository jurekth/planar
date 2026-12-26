import { useEffect, useState, type CSSProperties } from "react";
import type { ItemColor } from "@newfront/domain";
import { Segmented } from "@newfront/ui/components/segmented";
import { mean } from "@newfront/data/statistics";
import type { HeroProps } from "./landing-page";
import { still } from "./still";
import "./concept.css";
import "./same-hero.css";

/** Hours of sleep from Monday to Sunday. All four weeks come to 49. */
const weeks: { name: string; color: ItemColor; hours: number[] }[] = [
  { name: "The clockwork", color: "purple", hours: [7, 7, 7, 7, 7, 7, 7] },
  { name: "The weekender", color: "orange", hours: [5, 5, 6, 6, 5, 11, 11] },
  { name: "The night shift", color: "blue", hours: [3, 11, 3, 11, 3, 11, 7] },
  { name: "The slide", color: "pink", hours: [11, 10, 8, 7, 6, 4, 3] },
];
const most = 12;

/** Four weeks an average can't tell apart. */
export function SameHero({ children }: HeroProps) {
  const [view, setView] = useState<"average" | "days">("days");
  const [chosen, setChosen] = useState(false);
  useEffect(() => {
    if (chosen || still()) return;
    const timer = setTimeout(
      () => setView(view === "days" ? "average" : "days"),
      view === "days" ? 3600 : 1900,
    );
    return () => clearTimeout(timer);
  }, [chosen, view]);
  return (
    <div className="hero-top">
      <div className="landing-claim">
        <h1>Four people, one average</h1>
        <div>
          <p>
            They all sleep 7 hours a night. Only one of them is fine. That’s why
            Planar shows you the days.
          </p>
          <div className="landing-actions">
            {children}
            <Segmented
              aria-label="Show"
              options={[
                { value: "average", label: "Average" },
                { value: "days", label: "Days" },
              ]}
              value={view}
              onValueChange={(view) => {
                setChosen(true);
                setView(view);
              }}
            />
          </div>
        </div>
      </div>
      <div className="same" data-view={view}>
        {weeks.map(({ name, color, hours }) => (
          <figure
            key={name}
            data-solid=""
            data-color={color}
            aria-label={`${name}: ${hours.join(", ")} hours`}
          >
            <figcaption>
              <strong>{mean(hours)}h</strong>
              {name}
            </figcaption>
            <div aria-hidden="true">
              {hours.map((hour, i) => (
                <i
                  key={i}
                  style={
                    {
                      "--share": (view === "days" ? hour : 7) / most,
                      "--i": i,
                    } as CSSProperties
                  }
                />
              ))}
            </div>
          </figure>
        ))}
      </div>
    </div>
  );
}
