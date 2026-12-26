import { useMemo, useRef, useState, type CSSProperties } from "react";
import { Button } from "@newfront/ui/components/button";
import { dayDate } from "@newfront/data/days";
import { time, whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear } from "./sample";
import { useSize } from "./stage";
import "./concept.css";
import "./glass-hero.css";

type Point = [x: number, y: number];
const date = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
});
/** How uneven the cracks are, the same every time. */
const uneven = [0.9, 0.35, 0.7, 0.1, 0.55, 0.95, 0.25, 0.8, 0.45, 0.05, 0.6];
const cracks = 11;

/** The pane in pieces around where it was hit. */
function shatter([x, y]: Point, width: number, height: number): Point[][] {
  /** Where a crack in a direction meets the edge. */
  const edge = (angle: number): Point => {
    const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
    const far = Math.min(
      dx > 0 ? (width - x) / dx : dx < 0 ? -x / dx : Infinity,
      dy > 0 ? (height - y) / dy : dy < 0 ? -y / dy : Infinity,
    );
    return [x + dx * far, y + dy * far];
  };
  const angles = uneven.map(
    (off, i) => ((i + off * 0.6) / cracks) * Math.PI * 2 - Math.PI,
  );
  const corners = (
    [
      [0, 0],
      [width, 0],
      [width, height],
      [0, height],
    ] as Point[]
  ).map((point) => ({
    point,
    angle: Math.atan2(point[1] - y, point[0] - x),
  }));
  return angles.flatMap((from, i) => {
    const to = angles[(i + 1) % cracks]! + (i === cracks - 1 ? Math.PI * 2 : 0);
    const [a, b] = [edge(from), edge(to)];
    const inner = ([ex, ey]: Point, share: number): Point => [
      x + (ex - x) * share,
      y + (ey - y) * share,
    ];
    const near = inner(a, 0.3 + uneven[i]! * 0.2);
    const next = inner(b, 0.3 + uneven[(i + 1) % cracks]! * 0.2);
    const between = corners
      .map(({ point, angle }) => ({
        point,
        angle: angle < from ? angle + Math.PI * 2 : angle,
      }))
      .filter(({ angle }) => angle > from && angle < to)
      .sort((one, other) => one.angle - other.angle)
      .map(({ point }) => point);
    return [
      [[x, y], near, next],
      [near, a, ...between, b, next],
    ] as Point[][];
  });
}

/** What helped after the last bad day, kept behind glass for the next one. */
export function GlassHero({ today, children }: HeroProps) {
  const [good] = useState(() => {
    const year = sampleYear(today);
    // The latest day that turned out well right after one that didn't.
    return year.findLast(
      ({ asleep, mood, reading, training }, i) =>
        mood >= 4 &&
        asleep >= 7 * 60 &&
        year[i - 1]?.mood === 2 &&
        (reading || training),
    )!;
  });
  const pane = useRef<HTMLButtonElement>(null);
  const size = useSize(pane);
  const [hit, setHit] = useState<Point>();
  const pieces = useMemo(
    () => (hit ? shatter(hit, size.width, size.height) : []),
    [hit, size],
  );
  const helped = [
    ["Slept", time(good.asleep)],
    ["Walked", whole(" steps")(good.steps)],
    good.training
      ? ["Trained", time(good.training)]
      : ["Read", time(good.reading)],
  ];
  return (
    <div className="hero-full glass" data-solid="" data-color="pink">
      <h1>In case of a bad day, break glass</h1>
      <div className="glass-box">
        <div aria-hidden={!hit}>
          <p>This turned it around on {date.format(dayDate(good.day))}</p>
          <dl>
            {helped.map(([name, value]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <button
          ref={pane}
          type="button"
          aria-label="Break the glass"
          data-broken={hit ? "" : undefined}
          disabled={!!hit}
          onClick={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            // A key press has no place, so it hits near the middle.
            setHit(
              event.detail
                ? [event.clientX - box.left, event.clientY - box.top]
                : [box.width * 0.46, box.height * 0.42],
            );
          }}
        >
          {hit && (
            <svg aria-hidden="true">
              {pieces.map((points, i) => {
                const [x, y] = points[1]!;
                return (
                  <polygon
                    key={i}
                    points={points.map((point) => point.join()).join(" ")}
                    style={
                      {
                        "--x": `${(x - hit[0]) * 0.35}px`,
                        "--turn": `${(uneven[i % cracks]! - 0.5) * 150}deg`,
                        "--wait": `${120 + (Math.hypot(x - hit[0], y - hit[1]) / size.width) * 420}ms`,
                      } as CSSProperties
                    }
                  />
                );
              })}
            </svg>
          )}
        </button>
      </div>
      <div className="glass-foot">
        <p>
          You’ve had bad days before, and you’ve got out of them before. Planar
          remembers how.
        </p>
        <div className="landing-actions">
          {children}
          {hit && (
            <Button
              size="lg"
              variant="secondary"
              onClick={() => setHit(undefined)}
            >
              New glass
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
