import {
  RepositoryFilePreview,
  RepositoryContents,
  CloneMenu,
} from "@/features/repositories";
import { DiffPanels } from "@/components/diff-panels";
import { IssueBody, IssueLabels } from "@/components/issue-content";
import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@newfront/ui/components/button";
import { Input } from "@newfront/ui/components/input";
import { Tooltip } from "@newfront/ui/components/tooltip";
import { toast } from "@/components/toast";
import {
  PriorityIcon,
  StatusIcon,
  type PipelineStatus,
} from "@/components/status-icon";
export const Route = createFileRoute("/_authenticated/design-system")({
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
      <h2>Repository presentation · sample content</h2>
      <CloneMenu url="https://example.com/team/project.git" />
      <RepositoryContents
        path=""
        entries={[
          { name: "hello.ts", path: "hello.ts", kind: "file", size: 30 },
        ]}
        links={{
          file: (path) => `#${encodeURIComponent(path)}`,
          raw: () => "data:text/plain,export%20const%20hello%20%3D%20true%3B",
        }}
      />
      <div id="hello.ts">
        <RepositoryFilePreview
          file={{
            name: "hello.ts",
            path: "hello.ts",
            size: 26,
            text: "export const hello = true;",
          }}
          links={{
            file: (path) => `#${encodeURIComponent(path)}`,
            raw: () => "data:text/plain,export%20const%20hello%20%3D%20true%3B",
          }}
        />
      </div>
      <IssueLabels
        labels={[{ id: "sample", name: "Documentation", color: "85858a" }]}
      />
      <IssueBody
        body="Sample issue description with **Markdown** and a checklist.

- [ ] Review the change"
      />
      <DiffPanels
        diff={
          "diff --git a/hello.ts b/hello.ts\n--- a/hello.ts\n+++ b/hello.ts\n@@ -1 +1 @@\n-export const hello = false;\n+export const hello = true;"
        }
      />
      <h2>View states</h2>
      <div className="flex gap-3">
        {["loading", "empty", "error"].map((s) => (
          <a className="tab-pill" key={s} href={`?mock=1&preview=${s}`}>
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
