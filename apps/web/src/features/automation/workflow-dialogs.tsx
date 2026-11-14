import { useState } from "react";
import { Button } from "@newfront/ui/components/button";
import {
  Dialog,
  DialogBody,
  DialogFooter,
  DialogForm,
} from "@newfront/ui/components/dialog";
import { Textarea } from "@newfront/ui/components/textarea";
import { HistoryIcon } from "@newfront/ui/components/icons";
import { EmptyState } from "@newfront/ui/components/presentation";
import type {
  DefinitionProblem,
  WorkflowGraph,
  WorkflowVersion,
} from "@newfront/domain";
import { QueryFailure } from "@/components/page-state";
import { CommandError } from "@/features/work/shared";

export function PublishDialog({
  workflowName,
  pending,
  error,
  problems,
  onPublish,
  onClose,
}: {
  workflowName: string;
  pending: boolean;
  error: string;
  problems: DefinitionProblem[];
  onPublish: (changelog: string) => void;
  onClose: () => void;
}) {
  const [changelog, setChangelog] = useState("");
  return (
    <Dialog
      variant="compose"
      title="Publish version"
      context={workflowName}
      onClose={onClose}
    >
      <DialogForm
        onSubmit={(e) => {
          e.preventDefault();
          onPublish(changelog.trim());
        }}
      >
        <DialogBody>
          <Textarea
            variant="plain"
            data-autofocus
            aria-label="Changelog"
            placeholder="What changed in this version?"
            required
            maxLength={20000}
            rows={4}
            value={changelog}
            onChange={(e) => setChangelog(e.target.value)}
          />
          {problems.length > 0 && (
            <ul className="wf-problem-list" role="alert">
              {problems.map((p, i) => (
                <li key={i}>{p.message}</li>
              ))}
            </ul>
          )}
          <CommandError error={error} />
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending || !changelog.trim()}>
            Publish
          </Button>
        </DialogFooter>
      </DialogForm>
    </Dialog>
  );
}

export function HistoryDialog({
  workflowName,
  versions,
  error,
  onRetry,
  graph,
  canRestore,
  pending,
  onRestore,
  onClose,
}: {
  workflowName: string;
  versions: WorkflowVersion[] | undefined;
  error: Error | null;
  onRetry: () => void;
  graph: WorkflowGraph;
  /** False while there are unsaved edits that a restore would discard. */
  canRestore: boolean;
  pending: boolean;
  onRestore: (version: WorkflowVersion) => void;
  onClose: () => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <Dialog
      variant="compose"
      title="Version history"
      context={workflowName}
      onClose={onClose}
    >
      <div className="wf-history">
        {error && <QueryFailure error={error} onRetry={onRetry} />}
        {versions?.length === 0 && (
          <EmptyState
            icon={<HistoryIcon size={20} />}
            title="No published versions"
          />
        )}
        {versions?.map((version) => (
          <section key={version.id} className="wf-version">
            <div className="wf-version-row">
              <span className="wf-version-number">v{version.number}</span>
              <p className="wf-version-log">{version.changelog}</p>
              <time
                className="wf-muted"
                dateTime={new Date(version.createdAt).toISOString()}
              >
                {new Date(version.createdAt).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                })}
              </time>
              <Button
                variant="ghost"
                size="sm"
                className="wf-compare"
                aria-expanded={open === version.id}
                onClick={() => setOpen(open === version.id ? null : version.id)}
              >
                {open === version.id ? "Hide changes" : "Compare"}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={!canRestore || pending}
                title={
                  canRestore ? undefined : "Save or discard your edits first"
                }
                onClick={() => onRestore(version)}
              >
                Restore
              </Button>
            </div>
            {open === version.id && (
              <VersionDiff version={version} graph={graph} />
            )}
          </section>
        ))}
      </div>
    </Dialog>
  );
}

function VersionDiff({
  version,
  graph,
}: {
  version: WorkflowVersion;
  graph: WorkflowGraph;
}) {
  const previous = version.definition.graph;
  const changes = [
    ...graph.nodes.flatMap((node) => {
      const prior = previous.nodes.find((v) => v.id === node.id);
      if (!prior) return [{ kind: "Added", name: node.name }];
      return JSON.stringify(prior) !== JSON.stringify(node)
        ? [{ kind: "Changed", name: node.name }]
        : [];
    }),
    ...previous.nodes
      .filter((node) => !graph.nodes.some((v) => v.id === node.id))
      .map((node) => ({ kind: "Removed", name: node.name })),
  ];
  return (
    <div className="wf-diff">
      <p className="wf-muted">Changes from v{version.number} to your draft</p>
      {changes.map((change) => (
        <p key={`${change.kind}:${change.name}`} className="wf-diff-row">
          <span data-change={change.kind}>{change.kind}</span>
          {change.name}
        </p>
      ))}
      {previous.edges.length !== graph.edges.length && (
        <p className="wf-diff-row">
          <span data-change="Changed">Routes</span>
          {previous.edges.length} to {graph.edges.length}
        </p>
      )}
      {changes.length === 0 && previous.edges.length === graph.edges.length && (
        <p>Draft matches this version.</p>
      )}
    </div>
  );
}
