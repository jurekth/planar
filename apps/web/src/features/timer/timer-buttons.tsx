import type { ReactNode } from "react";
import { timerExtension, duration } from "@newfront/domain";
import { Button, IconButton } from "@newfront/ui/components/button";
import {
  PauseIcon,
  PlayIcon,
  SkipIcon,
  StopIcon,
} from "@newfront/ui/components/icons";
import { Tooltip } from "@newfront/ui/components/tooltip";
import type { RunningState } from "@newfront/data/timer";

/** What can be done with a running timer, in the sidebar and expanded. */
type Props = { running: RunningState; size: "sm" | "lg" };

/** Only an icon in the sidebar, and labelled where there is room. */
function RoundButton({
  size,
  label,
  icon,
  ...props
}: {
  size: Props["size"];
  label: string;
  icon: ReactNode;
  variant: "default" | "secondary";
  "data-action": "pause" | "stop";
  "data-autofocus"?: boolean;
  onClick: () => void;
}) {
  return size === "lg" ? (
    <Button size="lg" {...props}>
      {icon}
      {label}
    </Button>
  ) : (
    <Tooltip label={label}>
      <IconButton className="timer-round" label={label} {...props}>
        {icon}
      </IconButton>
    </Tooltip>
  );
}
export function PauseButton({
  running: { paused, done, adjust },
  size,
}: Props) {
  if (done) return null;
  return (
    <RoundButton
      size={size}
      label={paused ? "Resume" : "Pause"}
      icon={paused ? <PlayIcon /> : <PauseIcon />}
      variant="default"
      data-action="pause"
      data-autofocus
      onClick={() => adjust(paused ? "resume" : "pause")}
    />
  );
}
export function StopButton({
  running: { done },
  size,
  onStop,
}: Props & { onStop: () => void }) {
  return (
    <RoundButton
      size={size}
      label="Stop"
      icon={<StopIcon />}
      variant={done ? "default" : "secondary"}
      data-action="stop"
      onClick={onStop}
    />
  );
}
/** Adds time to whatever the timer counts down, a break included. */
export function ExtendButton({ running: { plan, adjust }, size }: Props) {
  if (!plan) return null;
  return (
    <Button
      size={size === "lg" ? "lg" : "xs"}
      variant="secondary"
      aria-label={`Add ${timerExtension} minutes`}
      onClick={() => adjust("extend")}
    >
      +{duration(timerExtension)}
    </Button>
  );
}
export function SkipButton({
  running: { plan, resting, adjust },
  size,
}: Props) {
  if (!plan?.rest) return null;
  const label = resting ? "Skip break" : "Skip to break";
  return (
    <Tooltip label={label}>
      <Button
        size={size === "lg" ? "lg" : "xs"}
        variant="secondary"
        aria-label={label}
        onClick={() => adjust("skip")}
      >
        <SkipIcon size={size === "lg" ? 16 : 12} />
        Skip
      </Button>
    </Tooltip>
  );
}
