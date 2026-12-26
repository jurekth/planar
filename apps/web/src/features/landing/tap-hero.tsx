import { useEffect, useState, type CSSProperties } from "react";
import type { ItemColor } from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import {
  BookIcon,
  MealsIcon,
  PeopleIcon,
  SmileIcon,
  YogaIcon,
} from "@newfront/ui/components/icons";
import { clock } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import "./concept.css";
import "./tap-hero.css";

const things: { name: string; icon: typeof BookIcon; color: ItemColor }[] = [
  { name: "Ate", icon: MealsIcon, color: "orange" },
  { name: "Read", icon: BookIcon, color: "blue" },
  { name: "Stretched", icon: YogaIcon, color: "teal" },
  { name: "Laughed", icon: SmileIcon, color: "yellow" },
  { name: "Called home", icon: PeopleIcon, color: "pink" },
];
const minuteNow = () => {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
};
const hours = [0, 6, 12, 18];

/** Tracking itself: one press, stamped with the real time. */
export function TapHero({ children }: HeroProps) {
  const [entries, setEntries] = useState<{ thing: number; minute: number }[]>(
    [],
  );
  const [now, setNow] = useState(minuteNow);
  useEffect(() => {
    const timer = setInterval(() => setNow(minuteNow()), 1000);
    return () => clearInterval(timer);
  }, []);
  const latest = entries.at(-1);
  return (
    <div className="tap-hero">
      <div className="landing-claim">
        <h1>Press it when it happens</h1>
        {children}
      </div>
      <div className="tap-things">
        {things.map(({ name, icon: Icon, color }, thing) => {
          const times = entries.filter((entry) => entry.thing === thing).length;
          return (
            <button
              key={name}
              type="button"
              data-solid=""
              data-color={color}
              aria-label={`${name}, ${times} today`}
              onClick={() => {
                const minute = minuteNow();
                setNow(minute);
                setEntries([...entries, { thing, minute }]);
              }}
            >
              {/* Starts over with every press. */}
              <i key={times} data-pressed={times ? "" : undefined}>
                <Icon />
              </i>
              <span>
                {name}
                <b>{times || ""}</b>
              </span>
            </button>
          );
        })}
      </div>
      <div className="tap-day">
        <p aria-live="polite">
          {latest ? (
            <>
              <strong>
                {things[latest.thing]!.name} at{" "}
                {clock(Math.floor(latest.minute))}
              </strong>
              <Button
                variant="secondary"
                onClick={() => setEntries(entries.slice(0, -1))}
              >
                Undo
              </Button>
            </>
          ) : (
            <strong>Nothing yet today. Go on, press one.</strong>
          )}
        </p>
        <div
          className="tap-line"
          aria-hidden="true"
          style={{ "--now": now / 1440 } as CSSProperties}
        >
          {entries.map(({ thing, minute }, i) => (
            <i
              key={i}
              data-color={things[thing]!.color}
              style={{ "--at": minute / 1440, "--row": thing } as CSSProperties}
            />
          ))}
          <b>{clock(Math.floor(now))}</b>
          {/* Without the one that the time now would lie on. */}
          {hours
            .filter((hour) => Math.abs(hour * 60 + 60 - now) > 290)
            .map((hour) => (
              <span key={hour} style={{ "--at": hour / 24 } as CSSProperties}>
                {clock(hour * 60).replace(":00", "")}
              </span>
            ))}
        </div>
      </div>
    </div>
  );
}
