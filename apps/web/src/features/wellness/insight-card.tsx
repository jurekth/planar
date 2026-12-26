import type { ReactNode } from "react";
import type { ActivityIcon } from "@newfront/ui/components/icons";
import type { SummaryPart, Told } from "@newfront/data/insight-text";
import type { Series } from "@newfront/data/vitals";

/** One finding over a small picture of the days behind it. */
export function InsightCard({
  series,
  icon: Icon,
  told,
  children,
}: {
  series: Series;
  icon: typeof ActivityIcon;
  told: Told;
  children?: ReactNode;
}) {
  return (
    <article className="panel insight" data-series={series}>
      <span className="insight-icon">
        <Icon size={17} />
      </span>
      <p>
        {told.label}
        <span>
          <strong>{told.figure}</strong> {told.after}
        </span>
      </p>
      {children}
    </article>
  );
}

/** What a period came to, as one sentence with its figures in color. */
export function Summary({
  opening = "You",
  parts,
}: {
  opening?: string;
  parts: (Omit<SummaryPart, "figure"> & { figure: ReactNode })[];
}) {
  return (
    <p className="insight-summary">
      {opening}{" "}
      {parts.map(({ id, series, words: [before, after], figure }, i) => (
        <span key={id} data-series={series}>
          {i > 0 && (i === parts.length - 1 ? " and " : ", ")}
          {before} <strong>{figure}</strong>
          {after && " " + after}
        </span>
      ))}
      .
    </p>
  );
}
