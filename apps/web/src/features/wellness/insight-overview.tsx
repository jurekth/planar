import type { ReactNode } from "react";
import type { findInsights } from "@newfront/data/insights";
import { Value } from "./vitals";

type Insights = ReturnType<typeof findInsights>;

function Section({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <section>
      <header className="section-head">
        <h2>{title}</h2>
        {note && <span>{note}</span>}
      </header>
      {children}
    </section>
  );
}

/** The one day that stands out for each measure that has a best, among all the others. */
export function StandoutDays({
  standouts,
}: {
  standouts: Insights["standouts"];
}) {
  if (!standouts.length) return null;
  return (
    <Section title="Standout days">
      <ul className="insight-tiles">
        {standouts.map(({ id, series, name, date, value, days }) => (
          <li key={id} className="panel standout" data-series={series}>
            <p>
              {name} · <span>{date}</span>
            </p>
            <strong>
              <Value>{value}</Value>
            </strong>
            <span className="standout-days" aria-hidden="true">
              {days.map(({ day, share, best }) => (
                <i
                  key={day}
                  data-best={best}
                  style={{ height: share * 100 + "%" }}
                />
              ))}
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** The average of what is recorded most, within the range of its days. */
export function Averages({ usual }: { usual: Insights["usual"] }) {
  if (!usual.length) return null;
  return (
    <ul className="panel usual">
      {usual.map(({ id, series, icon: Icon, label, ...measure }) => (
        <li key={id} data-series={series}>
          <span className="insight-icon">
            <Icon size={16} />
          </span>
          <span>{label}</span>
          <strong>
            <Value>{measure.average}</Value>
          </strong>
          <div>
            <span className="usual-range" role="img" aria-label={measure.range}>
              <b
                style={{
                  left: measure.low + "%",
                  right: 100 - measure.high + "%",
                }}
              />
              <i style={{ left: measure.middle + "%" }} />
            </span>
            <p>
              <span>{measure.least}</span>
              <span>{measure.most}</span>
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
