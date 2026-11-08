import { MarkdownListItem } from "@/components/markdown-list-item";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { components } from "@/api/schema";

export function IssueLabels({
  labels,
}: {
  labels?: components["schemas"]["Label"][];
}) {
  if (!labels?.length) return null;
  return (
    <span className="flex flex-wrap gap-1.5">
      {labels.map((label) => {
        const color = /^[\da-f]{6}$/i.test(label.color || "")
          ? `#${label.color}`
          : undefined;
        return (
          <span
            key={label.id || label.name}
            className="inline-flex items-center gap-1.5 rounded-full border bg-background px-2 py-0.5 text-xs text-foreground"
            style={{ borderColor: color }}
          >
            <span
              className="size-1.5 rounded-full bg-muted-foreground"
              style={{ backgroundColor: color }}
              aria-hidden="true"
            />
            {label.name}
          </span>
        );
      })}
    </span>
  );
}

export function IssueBody({ body }: { body?: string }) {
  if (!body?.trim())
    return (
      <p className="text-sm text-muted-foreground">No description provided.</p>
    );
  return (
    <div className="repository-markdown">
      <Markdown
        remarkPlugins={[remarkGfm]}
        components={{ li: MarkdownListItem }}
      >
        {body}
      </Markdown>
    </div>
  );
}
