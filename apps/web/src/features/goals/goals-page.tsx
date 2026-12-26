import { useState } from "react";
import type { Goal, GoalContent } from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import { CheckIcon, GoalsIcon, PlusIcon } from "@newfront/ui/components/icons";
import { EmptyState } from "@newfront/ui/components/presentation";
import { Segmented } from "@newfront/ui/components/segmented";
import { daysThrough, todayKey } from "@newfront/data/days";
import type { Counted, GoalSources } from "@newfront/data/goal-measures";
import {
  goalGroups,
  outcome,
  standing,
  timing,
  type GoalGroup,
  type Progress,
} from "@newfront/data/goal-progress";
import { insightPeriods, useInsightSources } from "@newfront/data/insights";
import { GoalsArt } from "@/components/illustrations";
import { QueryFailure } from "@/components/page-state";
import { ViewHeader } from "@/components/view-layout";
import {
  ListLoading,
  PageHead,
  PeriodPicker,
  WellnessPage,
} from "@/features/wellness/shared";
import { Meter } from "@/features/wellness/vitals";
import { useGoalDialogs } from "./goal-dialogs";
import { GoalInsights } from "./goal-insights";
import "./goals.css";

export function GoalsPage() {
  const { data, error, refetch } = useInsightSources();
  if (data) return <Goals {...data} />;
  if (!error) return <ListLoading title="Goals" />;
  return (
    <section aria-label="Goals">
      <ViewHeader title="Goals" />
      <QueryFailure error={error} onRetry={() => void refetch()} />
    </section>
  );
}

function Goals({ goals, sources }: { goals: Goal[]; sources: GoalSources }) {
  const { open, dialogs } = useGoalDialogs(sources);
  const [view, setView] = useState<"current" | "history">("current");
  const [period, setPeriod] = useState(90);
  const today = todayKey();
  const since = daysThrough(today, period)[0]!;
  return (
    <>
      {goals.length ? (
        <WellnessPage title="Goals">
          <PageHead title="Goals">
            <Segmented
              aria-label="Goals view"
              value={view}
              onValueChange={(next) => setView(next as "current" | "history")}
              options={[
                { value: "current", label: "Current" },
                { value: "history", label: "History" },
              ]}
            />
            {view === "history" && (
              <PeriodPicker
                periods={insightPeriods}
                value={period}
                onChange={setPeriod}
              />
            )}
            <Button size="sm" onClick={() => open(null)}>
              <PlusIcon size={14} />
              Add goal
            </Button>
          </PageHead>
          {view === "current" ? (
            <div className="panel goals">
              {goalGroups(goals, sources).map((group) => (
                <GoalGroupRows key={group.title} group={group} onOpen={open} />
              ))}
            </div>
          ) : (
            <GoalInsights
              goals={goals}
              sources={sources}
              since={since}
              today={today}
            />
          )}
        </WellnessPage>
      ) : (
        <section aria-label="Goals">
          <ViewHeader title="Goals" />
          <EmptyState
            art={<GoalsArt />}
            title="No goals yet"
            description="Set one for a habit, your workouts or your health data, such as 3 workouts a week."
            action={<Button onClick={() => open(null)}>Add goal</Button>}
          />
        </section>
      )}
      {dialogs}
    </>
  );
}

/** Goals over the same days, under when those are up. */
function GoalGroupRows({
  group: { title, left, standings },
  onOpen,
}: {
  group: GoalGroup;
  onOpen: (goal: Goal) => void;
}) {
  return (
    <section aria-label={title}>
      <header>
        <h2>{title}</h2>
        {left && <span>{left}</span>}
      </header>
      <ul>
        {standings.map(({ goal, counted, progress }) => (
          <li key={goal.id} data-color={counted?.color ?? undefined}>
            <button
              className="goal"
              data-series={counted?.series ?? "neutral"}
              onClick={() => onOpen(goal)}
            >
              {counted && progress ? (
                <Standing
                  content={goal.content}
                  counted={counted}
                  progress={progress}
                />
              ) : (
                <>
                  <GoalsIcon size={16} />
                  <span className="goal-name">
                    Choose another habit
                    <small>This goal’s habit was archived or removed.</small>
                  </span>
                </>
              )}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Standing({
  content,
  counted,
  progress,
}: {
  content: GoalContent;
  counted: Counted;
  progress: Progress;
}) {
  const { icon: Icon, label, series } = counted;
  const when = timing(content, progress);
  return (
    <>
      <Icon size={16} />
      <span className="goal-name">
        {label}
        {when && <small>{when}</small>}
      </span>
      <Meter series={series} value={progress.total / content.target} />
      <span className="goal-standing">
        {standing(counted, content.target, progress.total)}
      </span>
      <span className="goal-outcome">
        {progress.reached && <CheckIcon size={12} />}
        {outcome(counted, content, progress)}
      </span>
    </>
  );
}
