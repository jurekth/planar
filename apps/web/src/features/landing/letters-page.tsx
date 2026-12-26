import { useState, type ReactNode } from "react";
import { todayKey } from "@newfront/data/days";
import { Enter, LandingFrame, StartToday } from "./landing-frame";
import { LettersHero } from "./letters-hero";
import { DataPart } from "./parts/data";
import { FoodPart } from "./parts/food";
import { HabitsPart } from "./parts/habits";
import { InsightsPart } from "./parts/insights";
import { PlanPart } from "./parts/plan";
import { SleepPart } from "./parts/sleep";
import { WeekPart } from "./parts/week";

const links = [
  { id: "plan", label: "Calendar" },
  { id: "sleep", label: "Sleep" },
  { id: "habits", label: "Habits" },
  { id: "food", label: "Food" },
  { id: "insights", label: "Insights" },
  { id: "week", label: "Weekly review" },
  { id: "data", label: "Your data" },
];

/** The letters of the claim carried through the page: every heading has one or
 * two at work, over a drawing of what they stand for. The app's own screens
 * stay out of it. */
export function LettersPage({ signedIn }: { signedIn: boolean }) {
  const [today] = useState(todayKey);
  return (
    <LandingFrame signedIn={signedIn} className="letters-page" links={links}>
      <LettersHero today={today}>
        <Enter signedIn={signedIn} size="lg" />
      </LettersHero>
      <LettersTour today={today} />
      <DataPart />
      <StartToday signedIn={signedIn} />
    </LandingFrame>
  );
}

export function LettersTour({
  today,
  children,
}: {
  today: string;
  children?: ReactNode;
}) {
  return (
    <>
      <PlanPart today={today} />
      <SleepPart today={today} />
      <HabitsPart today={today} />
      <FoodPart today={today} />
      <InsightsPart today={today} />
      <WeekPart today={today} />
      <section className="letters-more" aria-label="More in Planar">
        <p>
          Planar also <strong data-color="orange">times your focus</strong>,
          logs <strong data-color="purple">workouts</strong> set by set, counts
          toward your <strong data-color="yellow">goals</strong>, remembers{" "}
          <strong data-color="pink">birthdays</strong> and keeps your{" "}
          <strong data-color="teal">blood tests</strong>.
        </p>
        {children}
      </section>
    </>
  );
}
