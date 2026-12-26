import type { WeekNutrition } from "@newfront/data/nutrition-score";
import { nutritionSeries } from "@newfront/data/vitals";
import { Arc, Gauge, Meter, ScoreParts } from "./vitals";

/** How much of each nutrient's target the week's food supplied. */
export function NutritionScore({ week }: { week: WeekNutrition }) {
  return (
    <section className="panel">
      <header className="card-head">
        <h2 className="card-label">Nutrition score</h2>
        <span>{week.kind === "ready" ? "Last 7 days" : week.note}</span>
      </header>
      {week.kind === "ready" && (
        <div className="nutrition-score">
          <Gauge
            arcs={
              <Arc
                series={nutritionSeries(week.score.total / 100)}
                radius={91}
                width={15}
                length={week.score.total / 100}
              />
            }
          >
            <strong>{week.score.total}</strong>
            {week.level}
          </Gauge>
          <ScoreParts score={week.score} series={nutritionSeries} />
          {week.lowest.length > 0 && (
            <div>
              <h3>Lowest</h3>
              <dl className="macro-meters">
                {week.lowest.map(({ id, label, value, reached }) => (
                  <div key={id}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                    <Meter series={nutritionSeries(reached)} value={reached} />
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
