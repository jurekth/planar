import {
  Circle,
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
/** Status color has one meaning across lists and graph overlays. */
export function WorkStatus({ status }: { status: string }) {
  const human = status === "waiting on human" || status === "review";
  const done = [
    "succeeded",
    "done",
    "active",
    "published",
    "approved",
  ].includes(status);
  const failed = ["failed", "failing", "over budget"].includes(status);
  const Icon = human
    ? CheckCheck
    : done
      ? CheckCircle2
      : failed
        ? AlertCircle
        : status === "paused"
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
                    : Circle;
  const color = human
    ? "review"
    : done
      ? "verified"
      : failed
        ? "failed"
        : status === "running"
          ? "running"
          : "queued";
  return (
    <span className="work-status" style={{ color: `var(--status-${color})` }}>
      <Icon size={13} aria-hidden />
      {status}
    </span>
  );
}
