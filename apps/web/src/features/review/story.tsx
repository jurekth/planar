import { useRef, useState, type MouseEvent, type RefObject } from "react";
import { Button, IconButton } from "@newfront/ui/components/button";
import { ExpandedDialog } from "@newfront/ui/components/dialog";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
} from "@newfront/ui/components/icons";
import { weekPicture, type Chapter } from "@newfront/data/review-chapters";
import type { WeekReview } from "@newfront/data/review-week";
import { Summary } from "../wellness/insight-card";
import { Stage } from "./stage";

/** A touch that moves farther than this turns the page. */
const swipe = 48;

/**
 * The review over the whole window, one chapter at a time. It never moves on by
 * itself. Each page reshapes the days of the one before, until the last puts the
 * whole week together.
 */
export function Story({
  title,
  week,
  chapters,
  returnFocus,
  onClose,
}: {
  /** The week it is about. */
  title: string;
  week: WeekReview;
  chapters: Chapter[];
  returnFocus: RefObject<HTMLElement | null>;
  onClose: () => void;
}) {
  const [at, setAt] = useState(0);
  const touch = useRef(0);
  const last = chapters.length;
  const chapter = chapters[at];
  const open = (next: number) => {
    if (next >= 0 && next <= last) setAt(next);
  };
  /** The left third goes back and the rest goes on, as in other stories. */
  function press(event: MouseEvent<HTMLElement>) {
    if ((event.target as Element).closest("a, button")) return;
    // Selecting text isn't a tap.
    if (window.getSelection()?.toString()) return;
    const { left, width } = event.currentTarget.getBoundingClientRect();
    open(event.clientX - left < width / 3 ? at - 1 : at + 1);
  }
  return (
    <ExpandedDialog
      className="review-story"
      title={`Weekly review, ${title}`}
      fill
      returnFocus={returnFocus}
      onClose={onClose}
    >
      <div
        className="review-frame"
        data-series={chapter?.series ?? "neutral"}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") open(at + 1);
          if (event.key === "ArrowLeft") open(at - 1);
        }}
        onTouchStart={(event) => {
          touch.current = event.touches[0]!.clientX;
        }}
        onTouchEnd={(event) => {
          const moved = event.changedTouches[0]!.clientX - touch.current;
          if (Math.abs(moved) > swipe) open(moved < 0 ? at + 1 : at - 1);
        }}
      >
        <header>
          <div
            className="review-progress"
            role="img"
            aria-label={`Page ${at + 1} of ${last + 1}`}
          >
            {Array.from({ length: last + 1 }, (_, i) => (
              <i key={i} data-read={i <= at} />
            ))}
          </div>
          <span>{title}</span>
          <IconButton
            label="Previous"
            disabled={at === 0}
            focusableWhenDisabled
            onClick={() => open(at - 1)}
          >
            <ChevronLeftIcon />
          </IconButton>
          <IconButton
            label="Next"
            data-autofocus
            disabled={at === last}
            focusableWhenDisabled
            onClick={() => open(at + 1)}
          >
            <ChevronRightIcon />
          </IconButton>
          <IconButton label="Close" onClick={onClose}>
            <CloseIcon />
          </IconButton>
        </header>
        <div className="review-page" onClick={press}>
          <div aria-live="polite">
            <section key={at} className="review-words">
              {chapter ? (
                <Words chapter={chapter} />
              ) : (
                <>
                  <Summary
                    parts={chapters.map(({ figure, ...rest }, i) => ({
                      ...rest,
                      figure: (
                        <button type="button" onClick={() => open(i)}>
                          {figure}
                        </button>
                      ),
                    }))}
                  />
                  <Button size="lg" onClick={onClose}>
                    Done
                  </Button>
                </>
              )}
            </section>
          </div>
          <Stage
            days={week.days}
            picture={chapter ? chapter.picture : weekPicture(week)}
          />
        </div>
      </div>
    </ExpandedDialog>
  );
}

function Words({
  chapter: {
    id,
    color,
    figure,
    words: [before, after],
    note,
    legend,
  },
}: {
  chapter: Chapter;
}) {
  return (
    <>
      <h2>
        You {before} <strong data-color={color}>{figure}</strong> {after}
      </h2>
      {note && <p>{note}</p>}
      {legend && (
        <ul className="review-legend" data-chapter={id}>
          {legend.map(({ id, color, icon: Icon, name, detail }) => (
            <li key={id} data-color={color}>
              <Icon />
              <strong>{name}</strong>
              <span>{detail}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
