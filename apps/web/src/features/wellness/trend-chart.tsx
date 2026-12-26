import { useId, useState, type PointerEvent, type ReactNode } from "react";
import { plotTrend, type Trend } from "@newfront/data/trend";
import { Value } from "./vitals";

/** One measure over time. Pointing at the line reads out the nearest day. */
export function TrendChart({
  label,
  selected,
  onSelect,
  actions,
  children,
  ...trend
}: Trend & {
  label: string;
  selected?: string;
  onSelect: (day: string | undefined) => void;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  const { points, series, format, span, range, bars } = trend;
  const [hovered, setHovered] = useState<string>();
  const fade = useId();
  const plot = plotTrend(trend);
  const { x, y, line, named, status } = plot;
  const point = points.find((p) => p.day === (hovered ?? selected));
  const index = point ? points.indexOf(point) : points.length - 1;
  function nearest(e: PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    return plot.nearest(((e.clientX - box.left) / box.width) * 100);
  }
  const summary = points.length ? plot.summary(point) : null;
  const key = points.length ? plot.key(point) : [];
  return (
    <section className="panel trend-panel" data-series={series}>
      <header className="card-head">
        <h2 className="card-label">{label}</h2>
        {actions}
      </header>
      {summary && (
        <p className="trend-figure">
          <strong>
            <Value>{summary.value}</Value>
          </strong>
          <small>{summary.note}</small>
        </p>
      )}
      {key.length > 0 && (
        <ul className="trend-key">
          {key.map(({ series, label, text }) => (
            <li key={series} data-series={series}>
              {label} <strong>{text}</strong>
            </li>
          ))}
        </ul>
      )}
      {points.length < 2 ? (
        <p className="tracker-empty">Not enough readings for a trend.</p>
      ) : (
        <div className="trend">
          <div
            className="trend-plot"
            role="slider"
            tabIndex={0}
            aria-label={label}
            aria-valuemin={1}
            aria-valuemax={points.length}
            aria-valuenow={index + 1}
            aria-valuetext={
              named(points[index]!.day) + " · " + plot.reading(points[index]!)
            }
            onKeyDown={(e) => {
              const next: Record<string, number> = {
                ArrowRight: index + 1,
                ArrowUp: index + 1,
                ArrowLeft: index - 1,
                ArrowDown: index - 1,
                Home: 0,
                End: points.length - 1,
              };
              if (next[e.key] === undefined && e.key !== "Escape") return;
              if (e.key === "Escape" && !point) return;
              e.preventDefault();
              e.stopPropagation();
              setHovered(undefined);
              onSelect(
                e.key === "Escape"
                  ? undefined
                  : points[
                      Math.min(points.length - 1, Math.max(0, next[e.key]!))
                    ]!.day,
              );
            }}
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              setHovered(undefined);
              onSelect(nearest(e));
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId))
                onSelect(nearest(e));
              else if (e.pointerType === "mouse") setHovered(nearest(e));
            }}
            onPointerLeave={() => setHovered(undefined)}
          >
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <linearGradient id={fade} x2={0} y2={1}>
                <stop stopColor="var(--series)" stopOpacity={0.22} />
                <stop offset={1} stopColor="var(--series)" stopOpacity={0} />
              </linearGradient>
              {plot.marks.map((mark) => (
                <line key={mark} x2={100} y1={mark} y2={mark} />
              ))}
              {plot.band && <rect width={100} {...plot.band} />}
              {!bars && (
                <g key={label + span} className="trend-draw">
                  {!range && (
                    <path fill={`url(#${fade})`} d={line + "V100H0Z"} />
                  )}
                  <path className="trend-line" d={line} />
                </g>
              )}
            </svg>
            {bars &&
              points.map((p) => (
                <span
                  key={label + span + p.day}
                  className="trend-bar"
                  data-stacked={!!p.parts}
                  data-dimmed={!!point && p !== point}
                  style={{
                    left: x(p.day) + "%",
                    top: y(p.value) + "%",
                    width: `min(36px, ${plot.slot * 0.64}%)`,
                  }}
                >
                  {p.parts?.map((value, i) => (
                    <b
                      key={i}
                      data-series={key[i]!.series}
                      style={{ flexGrow: value }}
                    />
                  ))}
                </span>
              ))}
            {plot.average !== null && (
              <hr
                className="trend-average"
                style={{ top: plot.average + "%" }}
              />
            )}
            {point && !bars && (
              <b
                className="trend-cursor"
                style={{ left: x(point.day) + "%" }}
              />
            )}
            {!bars &&
              // Results are few and far between, so each one is marked.
              (range ? points : [point ?? points.at(-1)!]).map((p) => (
                <i
                  key={range ? p.day : "mark"}
                  data-series={status(p.value)}
                  data-current={p === (point ?? points.at(-1))}
                  style={{ left: x(p.day) + "%", top: y(p.value) + "%" }}
                />
              ))}
          </div>
          <div className="trend-scale" data-inset={!!range} aria-hidden="true">
            {plot.scale.map((value) => (
              <span key={value}>{format(value)}</span>
            ))}
          </div>
          <div className="trend-dates">
            {plot.dates.map((date, i) => (
              <span key={i}>{date}</span>
            ))}
          </div>
        </div>
      )}
      {children}
    </section>
  );
}
