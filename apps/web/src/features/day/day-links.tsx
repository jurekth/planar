import { Link } from "@tanstack/react-router";
import { Button } from "@newfront/ui/components/button";
import { Skeleton } from "@newfront/ui/components/skeleton";
import { useDayLinks, type DayScreen } from "@newfront/data/day-links";
import "./day-links.css";

/** What the other screens hold for a day, each opening on that day. */
export function DayLinks({ day, from }: { day: string; from: DayScreen }) {
  const { pending, links, failed, retry } = useDayLinks(day, from);
  // Keeps its place while loading, so stepping through days doesn't move the page.
  if (pending)
    return (
      <div className="day-links" role="status" aria-label="Loading this day">
        <Skeleton />
        <Skeleton />
        <Skeleton />
      </div>
    );

  if (!links.length && !failed) return null;
  return (
    <nav className="day-links" aria-label="Also on this day">
      {links.map(({ to, icon: Icon, label, names }) => (
        <Link
          key={to}
          to={to}
          // Todos are one list, whatever the day.
          search={to === "/todo" ? {} : { day }}
          className="ui-pill"
          title={names?.join("\n")}
        >
          <Icon />
          <span>{label}</span>
        </Link>
      ))}
      {failed && (
        <span role="alert">
          Couldn’t load everything from this day.
          <Button size="xs" variant="secondary" onClick={retry}>
            Try again
          </Button>
        </span>
      )}
    </nav>
  );
}
