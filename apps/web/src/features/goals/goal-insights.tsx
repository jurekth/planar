import type { Goal } from "@newfront/domain";
import { goalInsights, type GoalPlot } from "@newfront/data/goal-insights";
import type { GoalSources } from "@newfront/data/goal-measures";

/** How each goal went, for those with something recorded. */
export function GoalInsights({
  goals,
  sources,
  since,
  today,
}: {
  goals: Goal[];
  sources: GoalSources;
  /** The first day of the period shown. */
  since: string;
  today: string;
}) {
  const insights = goalInsights(goals, sources, since, today);
  if (!insights.length)
    return (
      <p className="panel tracker-empty">No goal activity in this period.</p>
    );
  return (
    <div className="goal-courses">
      {insights.map(
        ({ id, series, color, icon: Icon, label, aim, figure, note, plot }) => (
          <div key={id} data-color={color ?? undefined}>
            <article className="panel goal-course" data-series={series}>
              <header>
                <Icon size={16} />
                <h2>{label}</h2>
                <strong>{figure}</strong>
                <p>{aim}</p>
                {note && <span>{note}</span>}
              </header>
              <GoalFigure plot={plot} />
            </article>
          </div>
        ),
      )}
    </div>
  );
}

function GoalFigure({ plot }: { plot: GoalPlot }) {
  const line = <hr style={{ bottom: plot.target + "%" }} />;
  return (
    <figure aria-hidden="true">
      {plot.kind === "past" ? (
        <div
          className="goal-past"
          data-many={plot.bars.length > 45 || undefined}
        >
          {plot.bars.map(({ from, height, reached }) => (
            <i
              key={from}
              data-reached={reached || undefined}
              style={{ height: height + "%" }}
            />
          ))}
          {line}
        </div>
      ) : (
        <div className="goal-climb">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            <path d={plot.area} />
            <path data-line d={plot.line} />
            {plot.lead && <path data-line data-lead d={plot.lead} />}
          </svg>
          <i
            style={{
              left: plot.now.left + "%",
              bottom: plot.now.bottom + "%",
            }}
          />
          {line}
        </div>
      )}
      <figcaption>
        <span>{plot.ends[0]}</span>
        <span>{plot.ends[1]}</span>
      </figcaption>
    </figure>
  );
}
