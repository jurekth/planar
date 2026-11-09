import { FileCode2 } from "lucide-react";
type ChangedFile = {
  filename?: string;
  status?: string;
  additions?: number;
  deletions?: number;
};
function splitDiff(diff: string) {
  return diff
    .split(/(?=^diff --git )/m)
    .filter(Boolean)
    .map((section) => {
      const lines = section.trimEnd().split("\n");
      const name =
        lines.find((l) => l.startsWith("+++ b/"))?.slice(6) ||
        lines.find((l) => l.startsWith("--- a/"))?.slice(6) ||
        lines[0]!.replace(/^diff --git a\/.* b\//, "");
      let old = 0,
        next = 0;
      return {
        name,
        lines: lines.slice(1).map((text) => {
          const hunk = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(text);
          if (hunk) {
            old = Number(hunk[1]);
            next = Number(hunk[2]);
            return { text, old: null, next: null, kind: "hunk" };
          }
          if (
            text.startsWith("+++") ||
            text.startsWith("---") ||
            (!old && !next)
          )
            return { text, old: null, next: null, kind: "meta" };
          if (text.startsWith("+"))
            return { text, old: null, next: next++, kind: "added" };
          if (text.startsWith("-"))
            return { text, old: old++, next: null, kind: "deleted" };
          if (text.startsWith(" "))
            return { text, old: old++, next: next++, kind: "context" };
          return { text, old: null, next: null, kind: "meta" };
        }),
      };
    });
}
export function DiffPanels({
  diff,
  changedFiles = [],
}: {
  diff: string;
  changedFiles?: ChangedFile[];
}) {
  const files = splitDiff(diff);
  if (!files.length)
    return (
      <p className="py-6 text-muted-foreground">
        No textual diff is available.
      </p>
    );
  return (
    <div className="space-y-4">
      {files.map((file, index) => {
        const summary = changedFiles.find((f) => f.filename === file.name);
        return (
          <article key={`${file.name}-${index}`} className="diff-file">
            <header>
              <FileCode2 className="size-4 text-muted-foreground" />
              <h4>{file.name}</h4>
              <div className="ml-auto flex items-center gap-3 text-xs">
                {summary?.status && (
                  <span className="text-muted-foreground">
                    {summary.status}
                  </span>
                )}
                {summary?.additions != null && (
                  <span className="text-status-verified">
                    +{summary.additions}
                  </span>
                )}
                {summary?.deletions != null && (
                  <span className="text-status-failed">
                    −{summary.deletions}
                  </span>
                )}
              </div>
            </header>
            <div
              className="diff-code"
              tabIndex={0}
              aria-label={`Diff for ${file.name}`}
            >
              {file.lines.map((line, i) => (
                <div key={i} className={`diff-line diff-${line.kind}`}>
                  <span className="diff-gutter" aria-hidden="true">
                    {line.old}
                  </span>
                  <span className="diff-gutter" aria-hidden="true">
                    {line.next}
                  </span>
                  <code>{line.text || " "}</code>
                </div>
              ))}
            </div>
          </article>
        );
      })}
    </div>
  );
}
