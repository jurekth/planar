import { useState, type CSSProperties } from "react";
import { Slider } from "@newfront/ui/components/slider";
import { mean } from "@newfront/data/statistics";
import { clock } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear } from "./sample";
import "./concept.css";
import "./coffee-hero.css";

/** Minutes for half of the caffeine to go, for most people. */
const halfLife = 5 * 60;
const hour = (minutes: number) =>
  clock(minutes).replace(":00", "").replace(" ", "\u00a0");

/** What is left at bedtime of a coffee, by when it was drunk. */
export function CoffeeHero({ today, children }: HeroProps) {
  const [bed] = useState(
    () =>
      1440 +
      mean(
        sampleYear(today)
          .slice(-14)
          .map(({ bedtime }) => bedtime),
      ),
  );
  const [drunk, setDrunk] = useState(16 * 60);
  const left = 0.5 ** ((bed - drunk) / halfLife);
  const share = Math.round(left * 100);
  return (
    <div className="hero-side">
      <div className="landing-claim">
        <h1>Your {hour(drunk)} coffee is coming to bed</h1>
        <p>
          Caffeine halves about every five hours. At {clock(bed)}, when you
          usually turn in, {share}% of the cup is still up.
        </p>
        <div className="coffee-when">
          <Slider
            aria-label="Time of the coffee"
            value={drunk}
            onValueChange={setDrunk}
            min={6 * 60}
            max={22 * 60}
            step={30}
            text={clock}
          />
          <p>
            <span>6 AM</span>
            <span>10 PM</span>
          </p>
        </div>
        {children}
      </div>
      <div className="hero-stage coffee" data-solid="" data-color="orange">
        <div
          className="coffee-mug"
          role="img"
          aria-label={`${share}% of the coffee left at bedtime`}
          data-high={left > 0.6 ? "" : undefined}
          style={{ "--left": left } as CSSProperties}
        >
          <div>
            <i />
            <b>{share}%</b>
          </div>
        </div>
      </div>
    </div>
  );
}
