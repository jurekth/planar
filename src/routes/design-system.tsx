import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tooltip } from "@/components/tooltip";
import { toast } from "@/components/toast";
import {
  PriorityIcon,
  StatusIcon,
  type PipelineStatus,
} from "@/components/status-icon";
export const Route = createFileRoute("/design-system")({
  component: Foundations,
});
function Foundations() {
  return (
    <section className="foundation-preview">
      <h1>Interface foundations</h1>
      <p>Ayumi’s shared visual language</p>
      <h2>Typography</h2>
      <div className="space-y-3">
        <h1>Project title · 24px</h1>
        <h2>Section title · 20px</h2>
        <p className="text-[15px]">Description · 15px · Inter Variable</p>
        <p>Navigation and rows · 13px</p>
        <code>Code, diffs and logs · Geist Mono</code>
      </div>
      <h2>Surfaces</h2>
      <div className="flex flex-wrap gap-3">
        {["background", "sidebar", "card", "popover", "muted", "accent"].map(
          (v) => (
            <div
              key={v}
              className="rounded-lg border p-4"
              style={{ background: `var(--${v})` }}
            >
              {v}
            </div>
          ),
        )}
      </div>
      <h2>Pipeline</h2>
      <div className="flex flex-wrap gap-4">
        {(
          [
            "backlog",
            "queued",
            "running",
            "review",
            "blocked",
            "failed",
            "verified",
            "done",
            "canceled",
          ] as PipelineStatus[]
        ).map((s) => (
          <span key={s} className="flex items-center gap-2">
            <StatusIcon status={s} />
            {s}
          </span>
        ))}
      </div>
      <h2>Priority</h2>
      <div className="flex gap-4">
        {(["none", "low", "medium", "high", "urgent"] as const).map((p) => (
          <span key={p} className="flex items-center gap-2">
            <PriorityIcon priority={p} />
            {p}
          </span>
        ))}
      </div>
      <h2>Controls</h2>
      <div className="flex flex-wrap gap-3">
        <Tooltip label="Create an item">
          <Button onClick={() => toast("Foundation preview notification")}>
            Primary
          </Button>
        </Tooltip>
        <Button variant="outline">Secondary</Button>
        <Button variant="ghost">Ghost</Button>
        <Button disabled>Disabled</Button>
        <Input
          aria-label="Example input"
          placeholder="Search or enter a value"
          className="max-w-64"
        />
      </div>
      <h2>View states</h2>
      <div className="flex gap-3">
        {["loading", "empty", "error"].map((s) => (
          <a className="tab-pill" key={s} href={`?preview=${s}`}>
            {s}
          </a>
        ))}
      </div>
      <h2>Spacing</h2>
      <div className="flex gap-4">
        {[1, 2, 3, 4, 6, 8].map((v) => (
          <div
            key={v}
            className="bg-primary"
            style={{
              width: `calc(var(--space-unit) * ${v})`,
              height: "var(--row-height)",
            }}
          />
        ))}
      </div>
    </section>
  );
}
