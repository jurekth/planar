import type { CSSProperties, ReactNode } from "react";
import { Link, type LinkProps } from "@tanstack/react-router";
import {
  type Activity,
  type CalendarEvent,
  type Entries,
  display,
  level,
} from "@newfront/domain";
import { Button, buttonVariants } from "@newfront/ui/components/button";
import {
  ChevronRightIcon,
  type CalendarIcon,
} from "@newfront/ui/components/icons";
import { Skeleton } from "@newfront/ui/components/skeleton";
import { habitDays, shownHabits, upcoming } from "@newfront/data/dashboard";
import { dayDate, daysThrough } from "@newfront/data/days";
import { activityIcon } from "@newfront/data/activity-icon";
import { Dot } from "../wellness/shared";
import "./home.css";

const weekday = new Intl.DateTimeFormat("en-US", { weekday: "narrow" });

/** Shows its children once there are any, and until then why there are none. */
export function Card({
  to,
  icon: Icon,
  title,
  aside,
  queries = [],
  children,
}: {
  to: LinkProps["to"];
  icon: typeof CalendarIcon;
  title: string;
  aside?: string;
  /** What the children wait for. */
  queries?: { isError: boolean; refetch: () => unknown }[];
  children?: ReactNode;
}) {
  return (
    <section className="panel home-card" aria-label={title}>
      <header className="card-head">
        <h2>
          <Link to={to} className="card-label">
            <Icon size={15} />
            {title}
            <ChevronRightIcon size={12} />
          </Link>
        </h2>
        {aside && <span>{aside}</span>}
      </header>
      {children ??
        (queries.some((query) => query.isError) ? (
          <p className="tracker-empty" role="alert">
            Couldn’t load this.{" "}
            <Button
              size="xs"
              variant="secondary"
              onClick={() =>
                queries.forEach((query) => query.isError && query.refetch())
              }
            >
              Try again
            </Button>
          </p>
        ) : (
          <div className="home-loading" role="status" aria-label="Loading">
            <Skeleton />
            <Skeleton />
            <Skeleton />
          </div>
        ))}
    </section>
  );
}

export function More({ to, count }: { to: LinkProps["to"]; count: number }) {
  return (
    count > 0 && (
      <Link to={to} className="home-more">
        {count} more
      </Link>
    )
  );
}

/** What is on now and what comes in the next seven days. */
export function Upcoming({
  events,
  now,
}: {
  events: CalendarEvent[];
  now: number;
}) {
  const { days, more } = upcoming(events, now);
  if (!days.length)
    return <p className="tracker-empty">No events in the next 7 days</p>;
  return (
    <div className="agenda">
      {days.map(({ day, title, opens, items }) => (
        <section key={day}>
          <h3>{title}</h3>
          {!items.length && <p className="tracker-empty">Nothing planned</p>}
          <ul>
            {items.map(({ key, content, current, time }) => (
              <li key={key}>
                <Link
                  to="/calendar"
                  search={{ day: opens }}
                  data-color={content.color}
                >
                  <span>
                    <strong>{content.title}</strong>
                    {content.location && <small>{content.location}</small>}
                  </span>
                  {current && <span className="agenda-now">Now</span>}
                  <time>{time}</time>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <More to="/calendar" count={more} />
    </div>
  );
}
export function Habits({
  habits,
  rows,
  today,
}: {
  /** In the order to list them. */
  habits: Activity[];
  rows: { day: string; totals: Entries }[];
  today: string;
}) {
  if (!habits.length)
    return (
      <div className="home-start">
        <p className="tracker-empty">No habits yet</p>
        <Link
          to="/habits"
          className={buttonVariants({ variant: "secondary", size: "sm" })}
        >
          Choose habits
        </Link>
      </div>
    );
  const entries = new Map(rows.map(({ day, totals }) => [day, totals]));
  const days = daysThrough(today, habitDays);
  return (
    <>
      <div
        className="habit-week"
        style={{ "--days": habitDays } as CSSProperties}
      >
        <div aria-hidden="true">
          <span />
          {days.map((day) => (
            <small key={day} data-current={day === today || undefined}>
              {weekday.format(dayDate(day))}
            </small>
          ))}
          <small>Today</small>
        </div>
        <ul>
          {habits.slice(0, shownHabits).map((item) => {
            const Icon = activityIcon(item);
            const value = entries.get(today)?.[item.id];
            return (
              <li key={item.id} data-color={item.color}>
                <span>
                  <Icon size={15} />
                  <span>{item.name}</span>
                </span>
                {days.map((day) => (
                  <Dot
                    key={day}
                    level={level(item, entries.get(day)?.[item.id])}
                  />
                ))}
                <strong data-empty={value === undefined || undefined}>
                  {value === undefined ? (
                    <span aria-label="No entry today">—</span>
                  ) : (
                    display(item, value)
                  )}
                </strong>
              </li>
            );
          })}
        </ul>
      </div>
      <More to="/habits" count={habits.length - shownHabits} />
    </>
  );
}
