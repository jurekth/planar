import { useState, type CSSProperties } from "react";
import {
  markText,
  nearestMark,
  type InsightPlot,
} from "@newfront/data/insight-charts";

/** How near the pointer must come to one of many scattered marks, in pixels. */
const reach = 16;

/** The picture of a finding, over what its ends or parts are called. */
export function PlotFigure({ plot }: { plot: InsightPlot }) {
  return (
    <figure data-week={!!plot.curve || undefined}>
      <Plot plot={plot} />
      <figcaption data-centered={plot.centered}>
        {plot.names.map((name) => (
          <span key={name}>{name}</span>
        ))}
      </figcaption>
    </figure>
  );
}

/** A plot whose marks are read by pointing at them or with the arrow keys. */
function Plot({ plot }: { plot: InsightPlot }) {
  const { label, marks, band, levels, trend, curve } = plot;
  const [pointed, point] = useState<number>();
  const mark = pointed === undefined ? undefined : marks[pointed];
  return (
    <div
      className="insight-plot"
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={1}
      aria-valuemax={marks.length}
      aria-valuenow={(pointed ?? 0) + 1}
      aria-valuetext={
        (mark && markText(mark)) ?? "Use the arrow keys to read each value"
      }
      onKeyDown={(e) => {
        if (e.key === "Escape" && mark) {
          e.stopPropagation();
          point(undefined);
          return;
        }
        const from = pointed ?? -1;
        const next: Record<string, number> = {
          ArrowRight: from + 1,
          ArrowUp: from + 1,
          ArrowLeft: from - 1,
          ArrowDown: from - 1,
          Home: 0,
          End: marks.length - 1,
        };
        if (next[e.key] === undefined) return;
        e.preventDefault();
        e.stopPropagation();
        point(Math.max(0, Math.min(marks.length - 1, next[e.key]!)));
      }}
      onBlur={() => point(undefined)}
      onPointerMove={(e) => {
        const box = e.currentTarget.getBoundingClientRect();
        point(
          nearestMark(
            plot,
            { left: e.clientX - box.left, bottom: box.bottom - e.clientY },
            box,
            reach,
          ),
        );
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") point(undefined);
      }}
    >
      {band !== undefined && (
        <span className="insight-band" style={{ left: band + "%" }} />
      )}
      {levels.map(({ from, to, bottom }) => (
        <hr
          key={from}
          style={{
            left: from + "%",
            right: 100 - to + "%",
            bottom: bottom + "%",
          }}
        />
      ))}
      {(trend || curve) && (
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {trend && <line {...trend} />}
          {curve && <path d={curve} />}
        </svg>
      )}
      {marks.map((m, i) => (
        <i
          key={i}
          data-strong={m.strong}
          data-pointed={i === pointed}
          style={{ left: m.left + "%", bottom: m.bottom + "%" }}
        />
      ))}
      {mark && (
        <p
          className="insight-tip"
          data-before={mark.left > 50}
          style={
            {
              "--left": mark.left + "%",
              "--bottom": mark.bottom + "%",
            } as CSSProperties
          }
        >
          <small>{mark.when}</small>
          {mark.values.map(({ label, value }) => (
            <span key={label}>
              {label} <strong>{value}</strong>
            </span>
          ))}
        </p>
      )}
    </div>
  );
}
