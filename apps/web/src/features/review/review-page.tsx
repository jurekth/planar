import { useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { moveDay, weekStart } from "@newfront/domain";
import { Button, buttonVariants } from "@newfront/ui/components/button";
import { EmptyState } from "@newfront/ui/components/presentation";
import { Skeleton } from "@newfront/ui/components/skeleton";
import { dayRange, dayTitle, todayKey, weekTitle } from "@newfront/data/days";
import { chaptersOf } from "@newfront/data/review-chapters";
import { useReviewSources } from "@newfront/data/review-sources";
import {
  firstDay,
  lastWeek,
  reviewedWeek,
  reviewWeek,
  type Sources,
} from "@newfront/data/review-week";
import { DateSteps, DateTitle } from "@/components/date-picker";
import { ReviewArt } from "@/components/illustrations";
import { QueryFailure } from "@/components/page-state";
import { useDay } from "../day/use-day";
import { PageHead, WellnessPage } from "../wellness/shared";
import { Cover } from "./cover";
import { Story } from "./story";
import "./review.css";

/** Looks back on one week that is over. */
export function ReviewPage() {
  const { data: sources, isError, error, refetch } = useReviewSources();
  return (
    <WellnessPage title="Weekly review">
      {sources ? (
        <Opening sources={sources} />
      ) : isError ? (
        <QueryFailure error={error!} onRetry={() => void refetch()} />
      ) : (
        <div
          className="review-loading"
          role="status"
          aria-label="Loading weekly review"
        >
          <Skeleton className="loading-title" />
          <Skeleton />
          <Skeleton />
        </div>
      )}
    </WellnessPage>
  );
}

/** The week chosen, before looking back on it. */
function Opening({ sources }: { sources: Sources }) {
  const [day, setDay] = useDay();
  const [open, setOpen] = useState(false);
  const begin = useRef<HTMLButtonElement>(null);
  const today = todayKey();
  const latest = lastWeek(today);
  const start = reviewedWeek(day, today);
  const end = moveDay(start, 6);
  const week = useMemo(() => reviewWeek(sources, start), [sources, start]);
  const chapters = useMemo(() => chaptersOf(week), [week]);
  const first = useMemo(() => firstDay(sources), [sources]);
  if (!first || weekStart(first) > latest)
    return (
      <EmptyState
        art={<ReviewArt />}
        title={`Your first review comes on ${dayTitle(moveDay(latest, 14))}`}
        description="It looks back on what you record this week."
        action={
          <Link
            to="/habits"
            className={buttonVariants({ variant: "secondary" })}
          >
            Track habits
          </Link>
        }
      />
    );
  return (
    <>
      <PageHead
        title={
          <DateTitle
            min={weekStart(first)}
            max={moveDay(latest, 6)}
            value={start}
            onPick={setDay}
          >
            {weekTitle(start, today)}
          </DateTitle>
        }
      >
        <DateSteps
          unit="week"
          atToday={start === latest}
          atStart={start <= weekStart(first)}
          atEnd={start === latest}
          onToday={() => setDay(today)}
          onStep={(by) => setDay(moveDay(start, by * 7))}
        />
      </PageHead>
      {chapters.length ? (
        <Cover week={week} chapters={chapters}>
          <Button ref={begin} size="lg" onClick={() => setOpen(true)}>
            Look back
          </Button>
        </Cover>
      ) : (
        <p className="review-nothing">Too little was recorded this week</p>
      )}
      {open && (
        <Story
          title={dayRange(start, end)}
          week={week}
          chapters={chapters}
          returnFocus={begin}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
