import { useState, type CSSProperties } from "react";
import { moveDay, type ItemColor } from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import { Segmented } from "@newfront/ui/components/segmented";
import { dayDate } from "@newfront/data/days";
import type { HeroProps } from "./landing-page";
import "./concept.css";
import "./cake-hero.css";

const date = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
});
const people = [
  { name: "Ana", turns: 31, away: 3 },
  { name: "Emil", turns: 7, away: 6 },
  { name: "Grandma", turns: 84, away: 19 },
];
const colors: ItemColor[] = ["purple", "teal", "orange", "blue", "green"];

/** A birthday that wasn't forgotten, with a candle for every year. */
export function CakeHero({ today, children }: HeroProps) {
  const [who, setWho] = useState(people[0]!.name);
  const [blown, setBlown] = useState(false);
  const { name, turns, away } = people.find(({ name }) => name === who)!;
  // More than fit side by side stand in rows behind each other.
  const rows = Math.ceil(turns / 34);
  return (
    <div className="hero-full cake-hero" data-solid="" data-color="pink">
      <div className="landing-claim">
        <h1>Be the one who remembered</h1>
        <p aria-live="polite">
          {blown
            ? "Planar tells you a week ahead, on the day, and for three days after. Just in case."
            : `${name} turns ${turns} on ${date.format(dayDate(moveDay(today, away)))}. You have ${away} days to find a present.`}
        </p>
        <div className="landing-actions">
          {children}
          <Button
            size="lg"
            variant="secondary"
            onClick={() => setBlown(!blown)}
          >
            {blown ? "Light them again" : "Blow"}
          </Button>
          <Segmented
            aria-label="Whose birthday"
            options={people.map(({ name }) => ({ value: name, label: name }))}
            value={who}
            onValueChange={(name) => {
              setWho(name);
              setBlown(false);
            }}
          />
        </div>
      </div>
      <div
        className="cake"
        role="img"
        data-crowded={rows > 1 ? "" : undefined}
        aria-label={`A cake with ${turns} candles, ${blown ? "blown out" : "lit"}`}
      >
        {Array.from({ length: rows }, (_, row) => {
          const each = Math.ceil(turns / rows);
          const here = Math.min(each, turns - row * each);
          return (
            <div
              key={row}
              className="cake-candles"
              style={{ "--row": rows - 1 - row } as CSSProperties}
            >
              {Array.from({ length: here }, (_, i) => (
                <i
                  key={`${who} ${i}`}
                  data-color={colors[(i + row * 2) % colors.length]}
                  data-out={blown ? "" : undefined}
                  style={
                    {
                      "--i": i,
                      "--of": here,
                    } as CSSProperties
                  }
                />
              ))}
            </div>
          );
        })}
        <div className="cake-body">
          <strong>
            {name}, {turns}
          </strong>
        </div>
      </div>
    </div>
  );
}
