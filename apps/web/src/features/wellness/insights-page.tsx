import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { enoughToRelate } from "@newfront/domain";
import { buttonVariants } from "@newfront/ui/components/button";
import { EmptyState } from "@newfront/ui/components/presentation";
import { Disclosure } from "@newfront/ui/components/primitives";
import { todayKey } from "@newfront/data/days";
import {
  findInsights,
  insightPeriods,
  useInsightSources,
} from "@newfront/data/insights";
import { InsightsArt } from "@/components/illustrations";
import { ViewHeader } from "@/components/view-layout";
import { QueryFailure } from "@/components/page-state";
import { PageHead, PeriodPicker, ScreenLoading, WellnessPage } from "./shared";
import { InsightCard, Summary } from "./insight-card";
import { Averages, StandoutDays } from "./insight-overview";
import { PlotFigure } from "./plot";

/** Only what the recorded days clearly show. */
export function InsightsPage() {
  const { data, isError, error, refetch } = useInsightSources();
  if (data) return <Insights {...data} />;
  return (
    <section aria-label="Insights">
      <ViewHeader title="Insights" />
      {isError ? (
        <QueryFailure error={error!} onRetry={() => void refetch()} />
      ) : (
        <ScreenLoading title="Insights" />
      )}
    </section>
  );
}

function Insights({
  sources,
}: NonNullable<ReturnType<typeof useInsightSources>["data"]>) {
  const [period, setPeriod] = useState(90);
  const today = todayKey();
  const { insights, shared, summary, standouts, usual } = useMemo(
    () => findInsights(sources, today, period),
    [sources, today, period],
  );
  return (
    <WellnessPage title="Insights">
      <PageHead title="Insights">
        <PeriodPicker
          periods={insightPeriods}
          value={period}
          onChange={setPeriod}
        />
      </PageHead>
      {summary.length > 0 && <Summary parts={summary} />}
      {shared === null ? (
        <div className="insights">
          {insights.map(({ id, measure, told, plot }) => (
            <InsightCard
              key={id}
              series={measure.series}
              icon={measure.icon}
              told={told}
            >
              {plot && <PlotFigure plot={plot} />}
            </InsightCard>
          ))}
          <p className="insight-methods">Patterns, not proof of a cause.</p>
        </div>
      ) : (
        <NoFindings shared={shared} period={period} />
      )}
      <StandoutDays standouts={standouts} />
      {usual.length > 0 && (
        <Disclosure title="Usual ranges">
          <Averages usual={usual} />
        </Disclosure>
      )}
    </WellnessPage>
  );
}

/** How far the records are from a first pattern, or that they show none. */
function NoFindings({ shared, period }: { shared: number; period: number }) {
  const enough = shared >= enoughToRelate;
  return (
    <EmptyState
      art={<InsightsArt />}
      title={
        enough
          ? `No clear patterns in these ${period} days`
          : `${shared} of ${enoughToRelate} days recorded`
      }
      description={
        enough ? (
          "Keep recording. Only clear findings are shown."
        ) : (
          <>
            <span
              className="insight-progress"
              role="progressbar"
              aria-label="Days recorded"
              aria-valuemin={0}
              aria-valuemax={enoughToRelate}
              aria-valuenow={shared}
            >
              {Array.from({ length: enoughToRelate }, (_, i) => (
                <i key={i} data-done={i < shared || undefined} />
              ))}
            </span>
            Patterns need days with two things recorded, such as sleep and mood.
          </>
        )
      }
      action={
        !enough && (
          <>
            {(
              [
                ["/habits", "Track habits"],
                ["/connections", "Connect health data"],
              ] as const
            ).map(([to, label]) => (
              <Link
                key={to}
                to={to}
                className={buttonVariants({ variant: "secondary" })}
              >
                {label}
              </Link>
            ))}
          </>
        )
      }
    />
  );
}
