import { useEffect, useRef } from "react";
import { Bot, UserRound } from "lucide-react";
import { StatusIcon, type PipelineStatus } from "./status-icon";
import type { RunStep } from "@/mocks/pipeline";
import { Button } from "@newfront/ui/components/button";
export function AgentAvatar({ label }: { label: string }) {
  return (
    <span className="agent-avatar" role="img" aria-label={label}>
      <Bot />
    </span>
  );
}
export function RunTimeline({ steps }: { steps: RunStep[] }) {
  return (
    <ol className="run-timeline">
      {steps.map((step, i) => (
        <li key={i}>
          <StatusIcon status={step.status} />
          <div>
            <div className="flex items-baseline justify-between gap-3">
              <h4>{step.title}</h4>
              <time>{step.time}</time>
            </div>
            <p>{step.detail}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
export function LogViewer({ lines }: { lines: string[] }) {
  return (
    <section className="log-viewer" aria-label="Run logs">
      <header>
        Session output<span>{lines.length} lines</span>
      </header>
      <pre tabIndex={0}>
        {lines.length ? lines.join("\n") : "No output yet."}
      </pre>
    </section>
  );
}
export function CheckList({
  checks,
}: {
  checks: { name: string; status: PipelineStatus; detail: string }[];
}) {
  return (
    <ul className="check-list">
      {checks.map((c) => (
        <li key={c.name}>
          <StatusIcon status={c.status} />
          <span>
            {c.name}
            <small>{c.detail}</small>
          </span>
        </li>
      ))}
    </ul>
  );
}
export function ApprovalBar({
  onApprove,
  onReject,
  disabled = false,
}: {
  onApprove: () => void;
  onReject: () => void;
  disabled?: boolean;
}) {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (
        disabled ||
        !(event.ctrlKey || event.metaKey) ||
        event.key !== "Enter"
      )
        return;
      const dialog = bar.current?.closest("dialog");
      if (
        dialog &&
        (event.target as Element | null)?.closest("dialog") !== dialog
      )
        return;
      event.preventDefault();
      if (event.shiftKey) onReject();
      else onApprove();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [disabled, onApprove, onReject]);
  return (
    <div ref={bar} className="approval-bar">
      <UserRound className="size-4 text-muted-foreground" />
      <span>Human review required</span>
      <Button
        variant="outline"
        size="sm"
        disabled={disabled}
        onClick={onReject}
      >
        Request changes <kbd>Ctrl Shift Enter</kbd>
      </Button>
      <Button size="sm" disabled={disabled} onClick={onApprove}>
        Approve <kbd>Ctrl Enter</kbd>
      </Button>
    </div>
  );
}
