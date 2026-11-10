import {
  Circle,
  CircleDashed,
  Clock,
  Play,
  Pause,
  CheckCircle2,
  XCircle,
  SkipForward,
  AlertCircle,
  Zap,
  CheckCheck,
} from "lucide-react";
/** Shared status vocabulary for task rows, graph nodes, runs and queues. */
export function statusPresentation(status: string) {
  const human = ["waiting on human", "review", "waiting"].includes(status);
  const done = [
    "succeeded",
    "done",
    "active",
    "published",
    "approved",
    "verified",
  ].includes(status);
  const failed = ["failed", "failing", "over budget"].includes(status);
  const Icon = human
    ? CheckCheck
    : done
      ? CheckCircle2
      : failed
        ? AlertCircle
        : ["paused", "blocked"].includes(status)
          ? Pause
          : status === "skipped"
            ? SkipForward
            : status === "canceled"
              ? XCircle
              : status === "running"
                ? Play
                : status === "triggered"
                  ? Zap
                  : ["scheduled", "queued"].includes(status)
                    ? Clock
                    : status === "backlog"
                      ? CircleDashed
                      : Circle;
  const color = human
    ? "review"
    : done
      ? "verified"
      : failed
        ? "failed"
        : status === "running"
          ? "running"
          : status === "blocked"
            ? "blocked"
            : "queued";
  return {
    Icon,
    color,
    label: human
      ? "Waiting for review"
      : ["succeeded", "verified", "done"].includes(status)
        ? "Done"
        : status,
  };
}
export function WorkStatus({
  status,
  compact = false,
}: {
  status: string;
  compact?: boolean;
}) {
  const { Icon, color, label } = statusPresentation(status);
  return (
    <span
      className="work-status"
      title={label}
      aria-label={compact ? label : undefined}
      data-human={label === "Waiting for review"}
    >
      <Icon size={13} aria-hidden style={{ color: `var(--status-${color})` }} />
      {!compact && label}
    </span>
  );
}
