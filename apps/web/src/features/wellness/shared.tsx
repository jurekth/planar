import {
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
} from "react";
import { Segmented } from "@newfront/ui/components/segmented";
import { dayTitle, offsetDay, todayKey } from "@newfront/data/days";
import { useHealth } from "@newfront/data/health";
import { DateSteps, DateTitle } from "@/components/date-picker";
import { ViewHeader } from "@/components/view-layout";
import { Skeleton } from "@newfront/ui/components/skeleton";
import { QueryFailure } from "@/components/page-state";

/** The dashboard's page frame, so every screen shares its gutters and type. */
export function WellnessPage({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className="tracker" data-wide="true">
      <div className="dashboard-body">{children}</div>
    </section>
  );
}
/** Stands in for a screen's cards, in the places they will take. */
export function ScreenLoading({ title }: { title: string }) {
  const cards = (count: number) =>
    Array.from({ length: count }, (_, i) => <Skeleton key={i} />);
  return (
    <div className="tracker" data-wide="true">
      <div
        className="dashboard-body screen-loading"
        role="status"
        aria-label={"Loading " + title.toLowerCase()}
      >
        <Skeleton className="loading-title" />
        <div className="hero">{cards(2)}</div>
        <div className="kpis">{cards(4)}</div>
      </div>
    </div>
  );
}
/** Stands in for a screen that is one list under its page head. */
export function ListLoading({ title }: { title: string }) {
  return (
    <WellnessPage title={title}>
      <div
        className="list-loading"
        role="status"
        aria-label={"Loading " + title.toLowerCase()}
      >
        <Skeleton className="loading-title" />
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} />
        ))}
      </div>
    </WellnessPage>
  );
}
/** What the page is showing, with the controls that change it. */
export function PageHead({
  title,
  children,
}: {
  title: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="page-head">
      <h1>{title}</h1>
      {children && <div className="page-tools">{children}</div>}
    </header>
  );
}
/** The page head of a screen that is on one day, up to today. */
export function DayHead({
  day,
  through = day,
  onChange,
  children,
}: {
  /** The day named, which is earlier than `through` where that has no data. */
  day: string;
  /** The day asked for. */
  through?: string;
  onChange: (day: string) => void;
  children?: ReactNode;
}) {
  const today = todayKey();
  return (
    <PageHead
      title={
        <DateTitle max={today} value={day} onPick={onChange}>
          {dayTitle(day)}
        </DateTitle>
      }
    >
      <DateSteps
        unit="day"
        atToday={through === today}
        atEnd={through >= today}
        onToday={() => onChange(today)}
        // Back from the day named, so that every step changes it.
        onStep={(by) => onChange(offsetDay(by < 0 ? day : through, by))}
      />
      {children}
    </PageHead>
  );
}
export function PeriodPicker({
  periods,
  value,
  onChange,
}: {
  periods: readonly number[];
  value: number;
  onChange: (days: number) => void;
}) {
  return (
    <Segmented
      aria-label="Date range"
      value={String(value)}
      onValueChange={(days) => onChange(Number(days))}
      options={periods.map((days) => ({
        value: String(days),
        name: `Last ${days} days`,
        label: `${days}d`,
      }))}
    />
  );
}
/** Opens a scroller on its latest day where the days don't fit. */
export function useLatestInView(through: string, period: number) {
  const scroller = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [through, period]);
  return scroller;
}

type Health = NonNullable<ReturnType<typeof useHealth>["data"]>;
/** Shows a health screen once readings exist, and `empty` until then. */
export function HealthScreen({
  title,
  empty,
  children,
}: {
  title: string;
  empty: ReactNode;
  children: (readings: Health["readings"]) => ReactNode;
}) {
  const query = useHealth();
  if (query.data?.readings.length)
    return (
      <WellnessPage title={title}>{children(query.data.readings)}</WellnessPage>
    );
  return (
    <section aria-label={title}>
      <ViewHeader title={title} />
      {query.data ? (
        empty
      ) : query.isError ? (
        <QueryFailure
          error={query.error}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <ScreenLoading title={title} />
      )}
    </section>
  );
}
/** A square on the surrounding measure’s scale. */
export function Dot({ level, size }: { level: number; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="activity-dot"
      data-level={level}
      style={size ? ({ "--dot": size + "px" } as CSSProperties) : undefined}
    />
  );
}
