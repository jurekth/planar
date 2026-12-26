import { useState } from "react";
import type { Activity, Timer } from "@newfront/domain";
import { TimerIcon } from "@newfront/ui/components/icons";
import { Popover } from "@newfront/ui/components/primitives";
import { Select } from "@newfront/ui/components/select";
import { Tooltip } from "@newfront/ui/components/tooltip";
import { activityIcon } from "@newfront/data/activity-icon";
import { useTimedActivity, useTimerStart } from "@newfront/data/timer";
import { StopTimer } from "./stop-timer";
import { RunningTimer } from "./running-timer";
import { TimerForm } from "./timer-form";
import "./timer.css";

/** Starts and stops the one timer from any screen. */
export function TimerControl() {
  const timed = useTimedActivity();
  /** Kept while its dialog is open, which outlasts the timer itself. */
  const [stopping, setStopping] = useState<{ timer: Timer; item: Activity }>();
  /** Its button takes the place, and so the focus, of the menu it came from. */
  const [startedHere, setStartedHere] = useState(false);
  if (!timed) return null;
  const { running, items } = timed;
  const dialog = stopping && (
    <StopTimer {...stopping} onClose={() => setStopping(undefined)} />
  );
  return running ? (
    <RunningTimer
      key={running.timer.id}
      {...running}
      focus={startedHere}
      onStop={() => {
        setStartedHere(false);
        setStopping(running);
      }}
    >
      {dialog}
    </RunningTimer>
  ) : (
    <>
      <Start items={items} onStart={() => setStartedHere(true)} />
      {dialog}
    </>
  );
}

function Start({ items, onStart }: { items: Activity[]; onStart: () => void }) {
  const { item, choose, pending, problem, clearProblem, start } =
    useTimerStart(items);
  const [open, setOpen] = useState(false);
  if (!item) return null;
  return (
    <Popover.Root
      open={open}
      onOpenChange={(open) => {
        setOpen(open);
        clearProblem();
      }}
    >
      <Tooltip label="Start timer">
        <Popover.Trigger className="sidebar-link" aria-label="Start timer">
          <TimerIcon />
          <span className="sidebar-label">Start timer</span>
        </Popover.Trigger>
      </Tooltip>
      <Popover.Portal>
        <Popover.Positioner
          side="top"
          align="start"
          sideOffset={8}
          collisionPadding={12}
        >
          <Popover.Popup className="timer-popover">
            <TimerForm
              pending={pending}
              error={problem}
              onStart={(plan) => {
                onStart();
                start(plan);
              }}
            >
              <Popover.Title>Start timer</Popover.Title>
              <Select
                aria-label="Activity"
                value={item.id}
                onValueChange={choose}
                disabled={pending}
                options={items.map((item) => {
                  const Icon = activityIcon(item);
                  return {
                    value: item.id,
                    label: item.name,
                    icon: <Icon size={16} />,
                  };
                })}
              />
            </TimerForm>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
