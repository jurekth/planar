import type { ScoredReading } from "@newfront/domain";
import type { Measure } from "@newfront/data/health-measures";
import {
  trackPosition,
  unusualDays,
  unusualText,
} from "@newfront/data/unusual-days";
import type { Series } from "@newfront/data/vitals";

/** What was out of the ordinary, a sentence a day beside how far it was from usual. */
export function UnusualDays({
  readings,
  measures,
  through,
  period,
  selected,
  onSelect,
}: {
  readings: ScoredReading[];
  measures: Measure[];
  through: string;
  period: number;
  selected: { series: Series; day?: string };
  onSelect: (series: Series, day: string) => void;
}) {
  const days = unusualDays(readings, measures, through, period);
  return (
    <section className="panel unusual">
      <header className="card-head">
        <h2 className="card-label">Days that stood out</h2>
      </header>
      {!days.length ? (
        <p className="tracker-empty">Nothing unusual in these {period} days.</p>
      ) : (
        <ul>
          {days.map((unusual) => {
            const { day, measure } = unusual;
            const { date, label, value, delta } = unusualText(unusual);
            return (
              <li key={day}>
                <button
                  data-series={measure.key}
                  aria-pressed={
                    selected.series === measure.key && selected.day === day
                  }
                  onClick={() => onSelect(measure.key, day)}
                >
                  <time dateTime={day}>{date}</time>
                  <measure.icon size={16} />
                  <span className="unusual-label">{label}</span>
                  <strong>{value}</strong>
                  <small className="unusual-delta">{delta}</small>
                  <span className="unusual-track" aria-hidden="true">
                    <i style={{ left: trackPosition(unusual) + "%" }} />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
