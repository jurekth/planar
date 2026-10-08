type ChangedFile = { filename?: string; status?: string; additions?: number; deletions?: number };

function splitDiff(diff: string) {
  return diff.split(/(?=^diff --git )/m).filter(Boolean).map(section => {
    const lines = section.trimEnd().split("\n");
    const name = lines.find(line => line.startsWith("+++ b/"))?.slice(6)
      || lines.find(line => line.startsWith("--- a/"))?.slice(6)
      || lines[0].replace(/^diff --git a\/.* b\//, "");
    return { name, lines: lines.slice(1) };
  });
}

function diffLineClass(line: string) {
  if (line.startsWith("@@")) return "bg-sky-50 text-sky-800 dark:bg-sky-950/40 dark:text-sky-300";
  if (line.startsWith("+")) return "bg-emerald-50 text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200";
  if (line.startsWith("-")) return "bg-rose-50 text-rose-900 dark:bg-rose-950/30 dark:text-rose-200";
  if (line.startsWith(" ")) return "text-foreground";
  return "text-muted-foreground";
}

export function DiffPanels({ diff, changedFiles = [] }: { diff: string; changedFiles?: ChangedFile[] }) {
  const files = splitDiff(diff);
  if (files.length === 0) return <p className="rounded-xl border p-5 text-sm text-muted-foreground">No textual diff is available.</p>;

  return <div className="space-y-4">{files.map((file, index) => {
    const summary = changedFiles.find(item => item.filename === file.name);
    return <article key={`${file.name}-${index}`} className="overflow-hidden rounded-xl border bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/40 px-4 py-3">
        <h4 className="break-all font-mono text-sm font-semibold">{file.name}</h4>
        <div className="flex items-center gap-3 text-xs">
          {summary?.status && <span className="rounded-full border bg-background px-2 py-0.5 capitalize text-muted-foreground">{summary.status}</span>}
          {summary?.additions != null && <span className="text-emerald-700 dark:text-emerald-400">+{summary.additions}</span>}
          {summary?.deletions != null && <span className="text-rose-700 dark:text-rose-400">−{summary.deletions}</span>}
        </div>
      </div>
      <div className="overflow-x-auto py-2 font-mono text-xs leading-5">
        {file.lines.map((line, lineIndex) => <code key={lineIndex} className={`block min-w-max whitespace-pre px-4 ${diffLineClass(line)}`}>{line || " "}</code>)}
      </div>
    </article>;
  })}</div>;
}
