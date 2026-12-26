import { useState } from "react";
import { sampleRandom } from "@newfront/domain";
import { Slider } from "@newfront/ui/components/slider";
import { mean } from "@newfront/data/statistics";
import type { HeroProps } from "./landing-page";
import "./concept.css";
import "./scale-hero.css";

const count = 70;
/** How much is lost a day, below everything that water and dinner add. */
const pace = 0.033;
const weights = (() => {
  const random = sampleRandom(21);
  const days = Array.from(
    { length: count },
    (_, i) => 74.2 - i * pace + (random() + random() - 1) * 1.15,
  );
  // The last evening had pizza.
  days[count - 1] = days[count - 2]! + 1.1;
  return days.map((weight) => Math.round(weight * 10) / 10);
})();
const low = Math.min(...weights) - 0.35;
const high = Math.max(...weights) + 0.35;
const x = (day: number) => ((day + 0.5) / count) * 100;
const y = (weight: number) => ((high - weight) / (high - low)) * 100;
const signed = (value: number) =>
  Math.abs(value) < 0.05
    ? "0.0 kg"
    : `${value < 0 ? "−" : "+"}${Math.abs(value).toFixed(1)} kg`;

/** Noise on a scale, and the trend that shows once days are averaged. */
export function ScaleHero({ children }: HeroProps) {
  const [over, setOver] = useState(1);
  const smooth = weights.map((_, i) =>
    mean(weights.slice(Math.max(0, i - over + 1), i + 1)),
  );
  const change = smooth.at(-1)! - smooth.at(-2)!;
  const month = smooth.at(-1)! - smooth.at(-31)!;
  return (
    <div className="scale-hero">
      <div className="landing-claim">
        <h1>You didn’t gain a kilo overnight</h1>
        {children}
      </div>
      <div className="scale-stage" data-solid="" data-color="teal">
        <div className="scale-numbers" aria-live="polite">
          <p>
            <strong>{signed(change)}</strong>since yesterday
          </p>
          <p>
            <strong>{signed(month)}</strong>in 30 days
          </p>
        </div>
        <div className="scale-chart" aria-hidden="true">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            <polyline
              points={smooth
                .map((weight, i) => `${x(i)},${y(weight)}`)
                .join(" ")}
            />
          </svg>
          {weights.map((weight, i) => (
            <i key={i} style={{ left: `${x(i)}%`, top: `${y(weight)}%` }} />
          ))}
          <b
            style={{ left: `${x(count - 1)}%`, top: `${y(smooth.at(-1)!)}%` }}
          />
        </div>
        <div className="scale-over">
          <Slider
            aria-label="Days averaged"
            value={over}
            onValueChange={setOver}
            min={1}
            max={21}
            step={1}
            text={(value) => (value === 1 ? "Every day" : `${value} days`)}
          />
          <p>
            {over === 1
              ? "What the scale says. Drag to average more days."
              : over < 7
                ? `Averaged over ${over} days. Mostly dinner and water.`
                : `Averaged over ${over} days. There’s the trend.`}
          </p>
        </div>
      </div>
    </div>
  );
}
