import type { Activity, Timer } from "@newfront/domain";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { flushSync } from "react-dom";
import { IconButton } from "@newfront/ui/components/button";
import {
  ChevronDownIcon,
  CoffeeIcon,
  ExpandIcon,
  PauseIcon,
  SoundIcon,
  StopIcon,
} from "@newfront/ui/components/icons";
import { Tooltip } from "@newfront/ui/components/tooltip";
import { activityIcon } from "@newfront/data/activity-icon";
import {
  usePhaseEnds,
  useRunning,
  type RunningState,
} from "@newfront/data/timer";
import { useSoundMix, type SoundMix } from "@newfront/data/timer-sounds";
import { chime } from "./chime";
import { remind } from "@/components/toast";
import { ExpandedTimer } from "./expanded-timer";
import { playSounds, prepare } from "./sounds";
import {
  ExtendButton,
  PauseButton,
  SkipButton,
  StopButton,
} from "./timer-buttons";

const player = { prepare, play: playSounds };

/** The running timer in the sidebar and expanded. Its sounds end with it. */
export function RunningTimer({
  timer,
  item,
  focus,
  onStop,
  children,
}: {
  timer: Timer;
  item: Activity;
  focus: boolean;
  onStop: () => void;
  /** A dialog about the timer, on top of whichever view is open. */
  children: ReactNode;
}) {
  const running = useRunning(timer, item);
  const { paused, done } = running;
  const mix = useSoundMix(!paused && !done, player);
  const toggle = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(false);
  const expand = (next: boolean) => morph(() => setExpanded(next));

  usePhaseEnds(timer, running, item, (notice) => {
    chime();
    remind(notice);
  });

  return (
    <>
      <SidebarTimer
        running={running}
        item={item}
        mix={mix}
        toggle={toggle}
        focus={focus}
        onStop={onStop}
        expanded={expanded}
        onExpand={() => expand(true)}
      />
      {expanded ? (
        <ExpandedTimer
          running={running}
          item={item}
          mix={mix}
          returnFocus={toggle}
          onStop={onStop}
          onClose={() => expand(false)}
        >
          {children}
        </ExpandedTimer>
      ) : (
        children
      )}
    </>
  );
}

/** Turns the sidebar timer into the expanded one or back, as named in timer.css. */
function morph(change: () => void) {
  const still =
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.hasAttribute("data-reduced-motion");
  if (still || !document.startViewTransition) return change();
  const { ready } = document.startViewTransition(() => flushSync(change));
  // Skipped when the window changes size or is hidden. The change still happens.
  ready.catch(() => undefined);
}

/** Its row unfolds what can be done with the timer. */
function SidebarTimer({
  running,
  item,
  mix,
  toggle,
  focus,
  expanded,
  onStop,
  onExpand,
}: {
  running: RunningState;
  item: Activity;
  mix: SoundMix;
  toggle: RefObject<HTMLButtonElement | null>;
  focus: boolean;
  /** The expanded timer covers the page, and closes back into this one. */
  expanded: boolean;
  onStop: () => void;
  onExpand: () => void;
}) {
  const { paused, done, resting, name, passed, minutes, text } = running;
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const Icon = paused ? PauseIcon : resting ? CoffeeIcon : activityIcon(item);
  const short = done
    ? "Done"
    : minutes < 60
      ? `${minutes}m`
      : `${Math.floor(minutes / 60)}h`;

  useEffect(() => {
    if (!open || expanded) return;
    // Beside a narrow sidebar the panel covers the page, so a click there closes it.
    const press = (event: PointerEvent) => {
      if (
        !root.current?.contains(event.target as Node) &&
        getComputedStyle(panel.current!).position === "absolute"
      )
        setOpen(false);
    };
    document.addEventListener("pointerdown", press);
    return () => document.removeEventListener("pointerdown", press);
  }, [open, expanded]);

  return (
    <div
      ref={root}
      className="timer"
      data-open={open}
      data-paused={paused}
      data-expanded={expanded}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        setOpen(false);
        toggle.current?.focus();
      }}
    >
      <div className="timer-running">
        <button
          ref={toggle}
          type="button"
          autoFocus={focus}
          className="timer-toggle"
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={running.label}
          onClick={() => setOpen(!open)}
        >
          <Icon />
          <span className="sidebar-label truncate">{name}</span>
          <time className="sidebar-label">{done ? "Done" : text}</time>
          <small>{short}</small>
          <ChevronDownIcon className="sidebar-label timer-chevron" />
        </button>
        <Tooltip label={`Stop ${item.name}`}>
          <IconButton
            className="sidebar-label timer-stop"
            label={`Stop ${item.name}`}
            onClick={onStop}
          >
            <StopIcon />
          </IconButton>
        </Tooltip>
      </div>
      <div ref={panel} id={panelId} className="timer-panel" inert={!open}>
        <div>
          <div className="timer-details">
            <strong>{name}</strong>
            <div className="timer-main">
              <time>{text}</time>
              <PauseButton running={running} size="sm" />
              <StopButton running={running} size="sm" onStop={onStop} />
            </div>
            {passed !== null && (
              <div className="timer-track" aria-hidden="true">
                <i style={{ width: passed * 100 + "%" }} />
              </div>
            )}
            <small className="timer-status">{running.status}</small>
            <div className="timer-more">
              <ExtendButton running={running} size="sm" />
              <SkipButton running={running} size="sm" />
              {mix.chosen.length > 0 && (
                <Tooltip label="Turn off sounds">
                  <IconButton
                    label="Turn off sounds"
                    onClick={() => {
                      mix.clear();
                      toggle.current?.focus();
                    }}
                  >
                    <SoundIcon />
                  </IconButton>
                </Tooltip>
              )}
              <Tooltip label="Expand">
                <IconButton label="Expand" onClick={onExpand}>
                  <ExpandIcon />
                </IconButton>
              </Tooltip>
            </div>
            {running.failed && (
              <p role="alert">Couldn’t change the timer. Try again.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
