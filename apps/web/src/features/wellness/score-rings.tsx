import { scoreLevel, type ScoredReading } from "@newfront/domain";
import { dayNote } from "@newfront/data/days";
import { scoreHistories, type Series } from "@newfront/data/vitals";
import { Arc, Gauge, Sparkline } from "./vitals";

/** The latest scores as rings. Each one opens its history below. */
export function ScoreRings({
  readings,
  today,
  selected,
  onSelect,
}: {
  readings: ScoredReading[];
  /** The day in the heading. Scores from earlier days name theirs. */
  today: string;
  selected: Series;
  onSelect: (key: Series) => void;
}) {
  const rings = scoreHistories(readings);
  if (!rings.length) return null;
  return (
    <section className="panel rings" aria-label="Scores">
      <Gauge
        arcs={rings.map(({ series, value }, i) => (
          <Arc
            key={series}
            series={series}
            radius={89 - i * 23}
            width={19}
            length={value / 100}
          />
        ))}
      />
      <div className="ring-rows">
        {rings.map(({ series, label, value, day, values }) => (
          <button
            key={series}
            data-series={series}
            aria-pressed={series === selected}
            onClick={() => onSelect(series)}
          >
            <span>
              {label}
              <small>
                {scoreLevel(value)}
                {day !== today && " · " + dayNote(day)}
              </small>
            </span>
            <Sparkline values={values} />
            <strong>{value}</strong>
          </button>
        ))}
      </div>
    </section>
  );
}
