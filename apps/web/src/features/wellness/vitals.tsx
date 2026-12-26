import type { Score } from "@newfront/domain";
import { useId, type ReactNode } from "react";
import type { ActivityIcon } from "@newfront/ui/components/icons";
import { scorePartLabels, type Series } from "@newfront/data/vitals";
import { smoothPath } from "@newfront/data/smooth-path";

/** A formatted value whose numbers lead and whose units step back. */
export function Value({ children }: { children: string }) {
  return (
    <span className="value">
      {children.split(/([\d.,:]+)/).map((text, i) =>
        // Splitting by a captured group puts the numbers at odd positions.
        i % 2 || text === "—" ? text : text && <small key={i}>{text}</small>,
      )}
    </span>
  );
}

/** The latest two weeks at a glance. */
const glance = 14;
export function Sparkline({ values: all }: { values: number[] }) {
  const values = all.slice(-glance);
  if (values.length < 2) return <span className="sparkline" />;
  const high = Math.max(...values);
  const low = Math.min(...values);
  const y = (value: number) => 92 - ((value - low) / (high - low || 1)) * 84;
  return (
    <span className="sparkline" aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <path
          d={smoothPath(
            values.map((value, i) => ({
              x: (i / (values.length - 1)) * 100,
              y: y(value),
            })),
          )}
        />
      </svg>
      <i style={{ top: y(values.at(-1)!) + "%" }} />
    </span>
  );
}

/** One measure's figure and comparison. */
export function KpiCard({
  series,
  icon: Icon,
  label,
  value,
  note,
  against,
  selected,
  onSelect,
}: {
  series: Series;
  icon: typeof ActivityIcon;
  label: string;
  value: string;
  note?: string;
  /** What the note compares with, as a tooltip and for screen readers. */
  against?: string;
  selected?: boolean;
  onSelect?: () => void;
}) {
  const content = (
    <>
      <span className="card-label">
        <Icon size={15} />
        {label}
      </span>
      <span className="kpi-figure">
        <strong>
          <Value>{value}</Value>
        </strong>
        {note && (
          <small title={against}>
            {note}
            {against && <span className="sr-only"> {against}</span>}
          </small>
        )}
      </span>
    </>
  );
  return onSelect ? (
    <button
      className="panel kpi"
      data-series={series}
      aria-pressed={selected}
      onClick={onSelect}
    >
      {content}
    </button>
  ) : (
    <div className="panel kpi" data-series={series}>
      {content}
    </div>
  );
}

/**
 * An arc on its own track. `start` and `length` are fractions of a full turn from the
 * top. Without a start its round end is centered on the top, so nested rings line up.
 */
export function Arc({
  series,
  radius,
  start,
  length,
  width = 17,
  round = true,
  track = true,
}: {
  series: Series;
  radius: number;
  start?: number;
  length: number;
  width?: number;
  round?: boolean;
  track?: boolean;
}) {
  // Round ends reach past the line, so it is shortened to end at the value.
  const end = round ? width / 2 / (2 * Math.PI * radius) : 0;
  const drawn = Math.max(
    0.001,
    start === undefined
      ? Math.min(length - end, 1 - 2 * end)
      : Math.min(1, length) - 2 * end,
  );
  const sheen = useId();
  return (
    <g data-series={series} className="arc" strokeWidth={width}>
      {/* The arc is turned to start at the top, so this runs from right to left. */}
      <linearGradient id={sheen} x1={0} y1={1} x2={0} y2={0}>
        <stop stopColor="var(--series)" />
        <stop offset={1} stopColor="var(--series-light)" />
      </linearGradient>
      {track && <circle r={radius} />}
      {length > 0 && (
        <circle
          className="arc-value"
          r={radius}
          pathLength={100}
          stroke={round ? `url(#${sheen})` : "var(--series)"}
          strokeLinecap={round ? "round" : "butt"}
          strokeDasharray={`${drawn * 100} 100`}
          transform={`rotate(${(start === undefined ? 0 : start + end) * 360 - 90})`}
        />
      )}
    </g>
  );
}
/** One or more arcs around a figure. */
export function Gauge({
  arcs,
  children,
}: {
  arcs: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="gauge">
      <svg viewBox="-100 -100 200 200" aria-hidden="true">
        {arcs}
      </svg>
      {children && <p>{children}</p>}
    </div>
  );
}
export function Meter({ series, value }: { series: Series; value: number }) {
  return (
    <span className="meter" data-series={series} aria-hidden="true">
      <i style={{ width: Math.min(1, Math.max(0, value)) * 100 + "%" }} />
    </span>
  );
}

/** Where a score's points came from. */
export function ScoreParts({
  score,
  series,
}: {
  score: Score;
  /** One for all, or one for the part of its points that each earned. */
  series: Series | ((earned: number) => Series);
}) {
  return (
    <dl className="score-parts">
      {score.parts.map(({ id, points, of, value, full }) => {
        const [label, detail] = scorePartLabels[id];
        return (
          <div key={id}>
            <dt>
              {label}
              <small>{detail(value, full)}</small>
            </dt>
            <dd>
              {points}
              <small> / {of}</small>
            </dd>
            <Meter
              series={
                typeof series === "function" ? series(points / of) : series
              }
              value={points / of}
            />
          </div>
        );
      })}
    </dl>
  );
}

export function Figures({
  items,
}: {
  items: { series: Series; label: string; value: string; note?: string }[];
}) {
  return (
    <dl className="figures">
      {items.map((item) => (
        <div key={item.label} data-series={item.series}>
          <dt>{item.label}</dt>
          <dd>
            <Value>{item.value}</Value>
            {item.note && <small>{item.note}</small>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
