import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { dayDate } from "@newfront/data/days";
import { whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear } from "./sample";
import "./concept.css";
import "./river-hero.css";

const longDate = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
});
/** Kilometers of the Rhine as its signs count them, from Lake Constance. */
const towns = [
  { km: 0, name: "Konstanz" },
  { km: 167, name: "Basel" },
  { km: 294, name: "Strasbourg" },
  { km: 498, name: "Mainz" },
  { km: 688, name: "Cologne" },
  { km: 858, name: "Emmerich" },
  { km: 1000, name: "Rotterdam" },
];
const sea = 1036;
/** Meters in a step. */
const stride = 0.72;
const river =
  "M1330,520 C1180,560 1130,470 1040,470 C930,470 960,330 850,300 C740,270 720,400 620,390 C500,378 540,220 420,200 C300,180 290,300 190,280 C130,268 120,170 60,150";

/** A year of steps laid along a river, down to the sea and back again. */
export function RiverHero({ today, children }: HeroProps) {
  const [days] = useState(() => {
    let km = 0;
    return sampleYear(today).map(({ day, steps }) => {
      km += (steps * stride) / 1000;
      return { day, km };
    });
  });
  const [at, setAt] = useState(121);
  const path = useRef<SVGPathElement>(null);
  const [spots, setSpots] = useState<{ x: number; y: number }[]>([]);
  const { day, km } = days[at]!;
  const back = km > sea;
  const along = back ? Math.max(0, 2 * sea - km) : km;
  useLayoutEffect(() => {
    const length = path.current!.getTotalLength();
    setSpots(
      [...towns.map(({ km }) => km), along].map((km) =>
        path.current!.getPointAtLength((km / sea) * length),
      ),
    );
  }, [along]);
  const here = spots.at(-1);
  const near = towns.reduce((best, town) =>
    Math.abs(town.km - along) < Math.abs(best.km - along) ? town : best,
  );
  return (
    <div className="hero-top">
      <div className="landing-claim">
        <h1>You walked to the sea and back</h1>
        <div>
          <p>
            A year of ordinary steps is {whole(" km")(days.at(-1)!.km)}. That’s
            the whole Rhine there and back, give or take a town, and mostly
            between the desk and the fridge.
          </p>
          {children}
        </div>
      </div>
      <div className="hero-stage river" data-solid="" data-color="green">
        <svg viewBox="0 60 1390 560" aria-hidden="true">
          <path ref={path} d={river} />
          <path
            d={river}
            pathLength={1}
            data-walked=""
            style={{ "--walked": Math.min(1, km / sea) } as CSSProperties}
          />
          {towns.map(({ name }, i) => {
            const spot = spots[i];
            return (
              spot && (
                <g key={name} transform={`translate(${spot.x} ${spot.y})`}>
                  <circle r="9" />
                  {/* Above it on the slopes, and below it in the bends. */}
                  <text
                    x={i === 0 ? 30 : i % 2 ? 0 : 22}
                    y={i === 0 ? -36 : i % 2 ? 62 : -26}
                    textAnchor={i === 0 ? "end" : i % 2 ? "middle" : "start"}
                  >
                    {name}
                  </text>
                </g>
              )
            );
          })}
          {here && (
            <circle className="river-walker" cx={here.x} cy={here.y} r="30" />
          )}
        </svg>
        <div className="river-foot">
          <p aria-live="polite">
            <strong>{whole(" km")(km)}</strong> by{" "}
            {longDate.format(dayDate(day))},{" "}
            {back ? "on the way back" : "going"} past {near.name}
          </p>
          <input
            type="range"
            aria-label="Day of the year"
            aria-valuetext={longDate.format(dayDate(day))}
            min={0}
            max={days.length - 1}
            value={at}
            onChange={(event) => setAt(event.currentTarget.valueAsNumber)}
            style={{ "--at": at / (days.length - 1) } as CSSProperties}
          />
        </div>
      </div>
    </div>
  );
}
