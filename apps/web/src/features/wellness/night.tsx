import { Link } from "@tanstack/react-router";
import { duration, type Night } from "@newfront/domain";
import { ChevronRightIcon } from "@newfront/ui/components/icons";
import { efficiency, hours, inBed, stagesOf } from "@newfront/data/night";
import { whole } from "@newfront/data/vitals";
import { Figures, Value } from "./vitals";

export function StageBar({ reading }: { reading: Night }) {
  return stagesOf(reading).map(
    ({ label, series, minutes }) =>
      minutes > 0 && (
        <i key={label} data-series={series} style={{ flexGrow: minutes }} />
      ),
  );
}

/** How long one night was and what it was made of. */
export function NightPanel({
  reading,
  linked = false,
}: {
  reading: Night;
  /** Opens the night on Sleep, from other screens. */
  linked?: boolean;
}) {
  const efficient = efficiency(reading);
  return (
    <section className="panel night">
      <header className="card-head">
        <h2 className="card-label">
          {linked ? (
            <Link
              to="/sleep"
              search={{ day: reading.day }}
              className="card-label"
            >
              Time asleep
              <ChevronRightIcon size={12} />
            </Link>
          ) : (
            "Time asleep"
          )}
        </h2>
        <span>{hours(reading)}</span>
      </header>
      <p className="hero-figure">
        <strong>
          <Value>{duration(reading.sleepMinutes)}</Value>
        </strong>
        <small>
          {duration(inBed(reading))} in bed
          {efficient !== null && ` · ${whole("%")(efficient)} efficiency`}
        </small>
      </p>
      <div className="night-stages" aria-hidden="true">
        <StageBar reading={reading} />
      </div>
      <Figures
        items={stagesOf(reading).map(({ label, series, minutes }) => ({
          series,
          label,
          value: duration(minutes),
          note: inBed(reading)
            ? whole("%")((minutes / inBed(reading)) * 100)
            : undefined,
        }))}
      />
    </section>
  );
}
