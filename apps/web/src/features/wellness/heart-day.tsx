import { useState } from "react";
import type { HeartDay, ScoredReading } from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import { Skeleton } from "@newfront/ui/components/skeleton";
import {
  heartFigures,
  heartSpans,
  plotHeart,
  useHeart,
} from "@newfront/data/heart";
import { useRecordsOf } from "@newfront/data/records";
import type { Workout } from "@newfront/data/workouts";
import { KpiCard, Value } from "./vitals";

/** Heart rate through one day, with the sleep and workouts behind it. */
export function HeartPanel({
  day,
  readings,
}: {
  day: string;
  readings: ScoredReading[];
}) {
  const heart = useHeart(day);
  const workouts = useRecordsOf("workout").data ?? [];
  if (heart.data)
    return (
      <HeartChart
        key={day}
        heart={heart.data}
        readings={readings}
        workouts={workouts}
      />
    );
  if (heart.data === null) return null;
  return heart.isError ? (
    <p className="panel tracker-empty" role="alert">
      Couldn’t load your heart rate.{" "}
      <Button size="xs" variant="secondary" onClick={() => heart.refetch()}>
        Try again
      </Button>
    </p>
  ) : (
    <Skeleton
      className="heart-loading"
      role="status"
      aria-label="Loading heart rate"
    />
  );
}

function HeartChart({
  heart,
  readings,
  workouts,
}: {
  heart: HeartDay;
  readings: ScoredReading[];
  workouts: Workout[];
}) {
  const [chosen, choose] = useState<number>();
  const spans = heartSpans(heart.day, readings, workouts);
  const plot = plotHeart(heart, spans);
  const { recorded } = plot;
  // The latest until another is chosen, which a new sync may have removed.
  const picked = chosen !== undefined && recorded.includes(chosen);
  const at = picked ? chosen : recorded.at(-1)!;
  const index = recorded.indexOf(at);
  const summary = plot.summary(at);
  return (
    <>
      <div className="kpis">
        {heartFigures(heart, spans).map((figure) => (
          <KpiCard key={figure.label} series="restingHeartRate" {...figure} />
        ))}
      </div>
      <section className="panel trend-panel" data-series="restingHeartRate">
        <header className="card-head">
          <h2 className="card-label">Heart rate</h2>
        </header>
        <p className="trend-figure">
          <strong>
            <Value>{summary.value}</Value>
          </strong>
          <small>{summary.note}</small>
        </p>
        {plot.key.length > 0 && (
          <ul className="trend-key">
            {plot.key.map(({ series, label, from, text }) => (
              <li key={from} data-series={series}>
                {label} <strong>{text}</strong>
              </li>
            ))}
          </ul>
        )}
        <div className="trend">
          <div
            className="trend-plot"
            role="slider"
            tabIndex={0}
            aria-label="Heart rate through the day"
            aria-valuemin={1}
            aria-valuemax={recorded.length}
            aria-valuenow={index + 1}
            aria-valuetext={`${summary.value}, ${summary.note}`}
            onKeyDown={(e) => {
              const next: Record<string, number> = {
                ArrowRight: index + 1,
                ArrowUp: index + 1,
                ArrowLeft: index - 1,
                ArrowDown: index - 1,
                PageUp: index + 12,
                PageDown: index - 12,
                Home: 0,
                End: recorded.length - 1,
              };
              if (next[e.key] === undefined && e.key !== "Escape") return;
              if (e.key === "Escape" && !picked) return;
              e.preventDefault();
              e.stopPropagation();
              choose(
                e.key === "Escape"
                  ? undefined
                  : recorded[
                      Math.min(recorded.length - 1, Math.max(0, next[e.key]!))
                    ],
              );
            }}
            onPointerDown={(e) => {
              if (e.button === 0)
                e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              const box = e.currentTarget.getBoundingClientRect();
              choose(plot.nearest(((e.clientX - box.left) / box.width) * 100));
            }}
            onPointerLeave={() => choose(undefined)}
            onBlur={() => choose(undefined)}
          >
            {plot.spans.map(({ series, from, left, width }) => (
              <span
                key={from}
                className="heart-span"
                data-series={series}
                style={{ left: left + "%", width: width + "%" }}
              />
            ))}
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {plot.marks.map((mark) => (
                <line key={mark} x2={100} y1={mark} y2={mark} />
              ))}
              <path className="heart-band" d={plot.band} />
              <path className="trend-line" d={plot.line} />
            </svg>
            {picked && (
              <b className="trend-cursor" style={{ left: plot.x(at) + "%" }} />
            )}
            <i
              data-current="true"
              style={{ left: plot.x(at) + "%", top: plot.y(at) + "%" }}
            />
          </div>
          <div className="trend-scale" aria-hidden="true">
            {plot.scale.map((rate) => (
              <span key={rate}>{rate}</span>
            ))}
          </div>
          <div className="trend-dates" aria-hidden="true">
            {plot.hours.map((hour, i) => (
              <span key={i}>{hour}</span>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
