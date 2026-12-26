import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { scoreLevel } from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import { Skeleton } from "@newfront/ui/components/skeleton";
import { dayNote } from "@newfront/data/days";
import { useLatestScores } from "@newfront/data/dashboard";
import type { WeekNutrition } from "@newfront/data/nutrition-score";
import {
  type latestScores,
  nutritionSeries,
  scores,
  type Series,
} from "@newfront/data/vitals";
import { HealthOffer } from "./health-setup";
import { Arc, Gauge } from "./vitals";

function Tile({
  series,
  label,
  value,
  note,
}: {
  series: Series;
  label: string;
  /** Out of 100, or null while it is unknown. */
  value: number | null;
  note: ReactNode;
}) {
  return (
    <>
      <span className="score-text">
        <span>{label}</span>
        <strong>{value ?? "—"}</strong>
        <small>{note}</small>
      </span>
      <Gauge
        arcs={
          <Arc
            series={series}
            radius={84}
            width={26}
            length={(value ?? 0) / 100}
          />
        }
      />
    </>
  );
}

/** The latest scores, ending with nutrition. Each opens its screen. */
export function ScoreTiles({
  tiles,
  nutrition,
}: {
  tiles: ReturnType<typeof latestScores>;
  nutrition: { value: number | null; note: ReactNode };
}) {
  return (
    <section className="score-tiles" aria-label="Scores">
      {tiles.map(({ series, label, value, day }) => (
        <Link
          key={series}
          to={series === "sleepScore" ? "/sleep" : "/health"}
          className="panel score-tile"
        >
          <Tile
            series={series}
            label={label}
            value={value}
            note={
              <>
                {scoreLevel(value)}
                <span className="score-day">{dayNote(day)}</span>
              </>
            }
          />
        </Link>
      ))}
      <Link to="/meals" className="panel score-tile">
        <Tile
          series={nutritionSeries((nutrition.value ?? 0) / 100)}
          label="Nutrition"
          {...nutrition}
        />
      </Link>
    </section>
  );
}

const nutritionTile = (week: WeekNutrition) =>
  week.kind === "ready"
    ? {
        value: week.score.total,
        note: (
          <>
            {week.level}
            <span className="score-day">7 days</span>
          </>
        ),
      }
    : { value: null, note: week.note };

/** The latest scores, or a way to get them. */
export function ScoreStrip() {
  const latest = useLatestScores();
  if (latest.kind === "failed")
    return (
      <p className="panel tracker-empty" role="alert">
        Couldn’t load your scores.{" "}
        <Button size="xs" variant="secondary" onClick={latest.retry}>
          Try again
        </Button>
      </p>
    );
  if (latest.kind === "loading")
    return (
      <div className="score-tiles" role="status" aria-label="Loading scores">
        {scores.map(({ series }) => (
          <Skeleton key={series} />
        ))}
        <Skeleton />
      </div>
    );
  if (latest.kind === "none") return null;
  if (latest.kind === "offer")
    return (
      <>
        <HealthOffer />
        {latest.nutrition.kind === "ready" && (
          <ScoreTiles tiles={[]} nutrition={nutritionTile(latest.nutrition)} />
        )}
      </>
    );
  return (
    <ScoreTiles
      tiles={latest.tiles}
      nutrition={nutritionTile(latest.nutrition)}
    />
  );
}
