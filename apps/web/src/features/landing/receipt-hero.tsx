import { useState } from "react";
import { Button } from "@newfront/ui/components/button";
import { dayDate, fullDate } from "@newfront/data/days";
import { whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear, type SampleDay } from "./sample";
import "./concept.css";
import "./receipt-hero.css";

const hours = (minutes: number) =>
  `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;

/** Where the 24 hours went. What wasn't recorded makes up the rest. */
function items(day: SampleDay) {
  const recorded = [
    ["Sleep", day.asleep],
    ["Awake in bed", day.wake - day.bedtime - day.asleep],
    ["Walking", Math.round(day.steps / 110)],
    ["Workout", day.training],
    ["Meals, 3", 150],
    ["Learning", day.learning],
    ["Reading", day.reading],
    ["Meditation", day.meditation * 10],
  ] as const;
  const rest = 1440 - recorded.reduce((sum, [, minutes]) => sum + minutes, 0);
  return [...recorded, ["Everything else", rest] as const].filter(
    ([, minutes]) => minutes > 0,
  );
}

function Receipt({ day, index }: { day: SampleDay; index: number }) {
  return (
    <>
      <header>
        <strong>Planar</strong>
        <span>{fullDate.format(dayDate(day.day))}</span>
        <span>No. {String(364 - index).padStart(4, "0")}</span>
      </header>
      <dl>
        {items(day).map(([name, minutes]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{hours(minutes)}</dd>
          </div>
        ))}
        <div>
          <dt>Total</dt>
          <dd>24:00</dd>
        </div>
      </dl>
      <dl>
        <div>
          <dt>Steps</dt>
          <dd>{whole()(day.steps)}</dd>
        </div>
        <div>
          <dt>Resting heart</dt>
          <dd>{day.heartRate} bpm</dd>
        </div>
        <div>
          <dt>Mood</dt>
          <dd>{day.mood} of 5</dd>
        </div>
      </dl>
    </>
  );
}

/** Any day adds up to 24 hours, so it prints as a receipt. */
export function ReceiptHero({ today, children }: HeroProps) {
  const [days] = useState(() => sampleYear(today).reverse());
  const [index, setIndex] = useState(0);
  /** The one torn off, until it has fallen out of sight. */
  const [torn, setTorn] = useState<number>();
  const [bars] = useState(() =>
    days.slice(0, 44).map(({ steps }) => Math.max(1, steps / 2600)),
  );
  const barcode = (
    <div className="receipt-bars" aria-hidden="true">
      {bars.map((width, i) => (
        <i key={i} style={{ flexGrow: width }} />
      ))}
    </div>
  );
  return (
    <div className="receipt-hero" data-solid="" data-color="yellow">
      <div className="landing-claim">
        <h1>Where did the day go?</h1>
        <p>Planar keeps the receipt. All 24 hours, itemized.</p>
        <div className="landing-actions">
          {children}
          <Button
            size="lg"
            variant="plain"
            onClick={() => {
              setTorn(index);
              setIndex((index + 1) % days.length);
            }}
          >
            Print the day before
          </Button>
        </div>
      </div>
      <div className="receipt-printer">
        <div key={index} className="receipt" aria-live="polite">
          <Receipt day={days[index]!} index={index} />
          {barcode}
        </div>
        {torn !== undefined && (
          <div
            key={`torn-${torn}`}
            className="receipt"
            data-torn=""
            aria-hidden="true"
            onAnimationEnd={() => setTorn(undefined)}
          >
            <Receipt day={days[torn]!} index={torn} />
            {barcode}
          </div>
        )}
      </div>
    </div>
  );
}
