import { useState } from "react";
import { moveDay } from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
} from "@newfront/ui/components/icons";
import { dayDate, shortDate } from "@newfront/data/days";
import { mean } from "@newfront/data/statistics";
import { clock, time, whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear, type SampleDay } from "./sample";
import "./concept.css";
import "./paper-hero.css";

const longDate = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
});
const weekday = new Intl.DateTimeFormat("en-US", { weekday: "long" });
const shown = 14;

/** The biggest news of a day, told as if it were some. */
function lead(day: SampleDay, week: SampleDay[]) {
  const rank = (of: (day: SampleDay) => number) =>
    week.filter((other) => of(other) > of(day)).length;
  if (day.training >= 60)
    return {
      title: `Local hero trains for ${time(day.training)}, takes stairs like a champion`,
      text: "Witnesses describe the effort as impressive. The couch, reached for comment, declined to say how long it had been waiting. Legs are expected to lodge a complaint in the morning.",
    };
  if (rank((d) => d.asleep) <= 1)
    return {
      title: `Area person sleeps ${time(day.asleep)}, wakes up reasonable`,
      text: "Experts call it one of the best nights of the week. Coffee was still consumed, sources say, but purely for pleasure. The alarm clock has been offered early retirement.",
    };
  if (rank((d) => d.steps) <= 1)
    return {
      title: `${whole()(day.steps)} steps recorded in single day, shoes “exhausted”`,
      text: "Most were taken on the way to somewhere else. A short detour past the bakery accounts for the rest and will not be investigated further.",
    };
  if (day.reading)
    return {
      title: `Book opened, read for ${time(day.reading)}, phone left on shelf`,
      text: "The phone, which had been lying face down, is said to be coping. Three chapters remain. Nobody in the household is allowed to talk about the ending.",
    };
  return {
    title: "Nothing much happens, everyone agrees it was lovely",
    text: "The day passed without incident. Tea was made. Plans for the evening were cancelled by mutual consent, and all involved went to bed content.",
  };
}

function Edition({ days, index }: { days: SampleDay[]; index: number }) {
  const day = days[index]!;
  const before = days.slice(index - shown + 1, index + 1);
  const week = before.slice(-7);
  const { title, text } = lead(day, week);
  const most = Math.max(...before.map(({ steps }) => steps));
  const usual = mean(week.map(({ asleep }) => asleep));
  const later = Math.round(day.asleep - usual);
  return (
    <>
      <div className="paper-line">
        <span>No. {whole()(index + 1)}</span>
        <span>{longDate.format(dayDate(day.day))}</span>
        <span>Circulation: 1</span>
      </div>
      <div className="paper-stories">
        <article>
          <h2>{title}</h2>
          <p>{text}</p>
        </article>
        <article>
          <h3>Steps up and down</h3>
          <div className="paper-bars" aria-hidden="true">
            {before.map(({ day, steps }) => (
              <i key={day} style={{ height: `${(steps / most) * 100}%` }} />
            ))}
          </div>
          <p>
            {whole()(day.steps)} on {weekday.format(dayDate(day.day))}, after a
            two-week high of {whole()(most)}.
          </p>
        </article>
        <article>
          <h3>The night</h3>
          <strong>{time(day.asleep)}</strong>
          <p>
            Up at {clock(day.wake)}.{" "}
            {Math.abs(later) < 5
              ? "As long as usual."
              : `${time(Math.abs(later))} ${later > 0 ? "more" : "less"} than usual this week.`}
          </p>
        </article>
        <article>
          <h3>Mood</h3>
          <strong>{day.mood} of 5</strong>
          <p>
            {day.mood >= 4
              ? "Sunny, with whistling."
              : day.mood === 3
                ? "Mild. Clearing up by evening."
                : "Cloudy. Snacks advised."}
          </p>
        </article>
        <article>
          <h3>Classifieds</h3>
          <p>
            <b>Wanted:</b> birthday present for Ana, before{" "}
            {shortDate.format(dayDate(moveDay(day.day, 3)))}. <b>Lost:</b> one
            sock. <b>Found:</b> time to read
            {day.reading ? `, ${time(day.reading)}` : ""}.
          </p>
        </article>
      </div>
    </>
  );
}

/** Any day as the front page of a newspaper with a single reader. */
export function PaperHero({ today, children }: HeroProps) {
  const [days] = useState(() => sampleYear(today));
  const last = days.length - 1;
  const [index, setIndex] = useState(last);
  return (
    <div className="paper-hero">
      <h1>The Daily You</h1>
      <div key={index} className="paper-edition">
        <Edition days={days} index={index} />
      </div>
      <div className="landing-actions">
        <p>Your life makes the news. Planar writes it down.</p>
        <Button
          size="lg"
          variant="secondary"
          disabled={index <= shown}
          onClick={() => setIndex(index - 1)}
        >
          <ChevronLeftIcon />
          Day before
        </Button>
        <Button
          size="lg"
          variant="secondary"
          disabled={index === last}
          onClick={() => setIndex(index + 1)}
        >
          Next day
          <ChevronRightIcon />
        </Button>
        {children}
      </div>
    </div>
  );
}
