import {
  Ban,
  Check,
  Circle,
  CircleDashed,
  CircleDot,
  Ellipsis,
  Clock3,
  LoaderCircle,
  Pause,
  X,
} from "lucide-react";
export type PipelineStatus =
  | "backlog"
  | "queued"
  | "running"
  | "review"
  | "blocked"
  | "failed"
  | "verified"
  | "done"
  | "canceled";
const icons = {
  backlog: CircleDashed,
  queued: Circle,
  running: CircleDot,
  review: Clock3,
  blocked: Pause,
  failed: X,
  verified: Check,
  done: Check,
  canceled: Ban,
};
export function StatusIcon({
  status,
  label,
  spinning = false,
}: {
  status: PipelineStatus;
  label?: string;
  spinning?: boolean;
}) {
  const Icon = spinning ? LoaderCircle : icons[status];
  return (
    <span
      className="status-icon"
      style={{ color: `var(--status-${status})` }}
      role="img"
      aria-label={label || status}
    >
      <Icon className={spinning ? "animate-spin" : ""} aria-hidden="true" />
    </span>
  );
}
export function PriorityIcon({
  priority,
}: {
  priority: "none" | "urgent" | "high" | "medium" | "low";
}) {
  const bars =
    priority === "high"
      ? 3
      : priority === "medium"
        ? 2
        : priority === "low"
          ? 1
          : 0;
  return (
    <span
      className={`priority-icon priority-${priority}`}
      role="img"
      aria-label={`${priority} priority`}
    >
      {priority === "urgent" ? (
        "!"
      ) : priority === "none" ? (
        <Ellipsis className="size-4" aria-hidden="true" />
      ) : (
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <rect
              key={i}
              x={2 + i * 4}
              y={10 - i * 3}
              width="3"
              height={4 + i * 3}
              rx="1"
              fill="currentColor"
              opacity={i < bars ? 1 : 0.2}
            />
          ))}
        </svg>
      )}
    </span>
  );
}
