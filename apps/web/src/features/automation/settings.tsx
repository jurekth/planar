import { Link } from "@tanstack/react-router";
import { EmptyState } from "@newfront/ui/components/presentation";
import { tagDisplayName } from "@/lib/tags";
import { useState } from "react";
import { Button } from "@newfront/ui/components/button";
import { ConfirmDialog } from "@newfront/ui/components/alert-dialog";
import { ViewHeader } from "@/components/view-layout";
import { PageLoading, QueryFailure } from "@/components/page-state";
import { useProductWorkspace } from "@/features/workspace";
import {
  useConfiguration,
  useProductQuery,
  useCommand,
} from "@/features/work/data";
import { CommandError } from "@/features/work/shared";
import { client } from "@/utils/orpc";
import { Catalogue } from "./catalogue";
export function SettingsSection({ section }: { section: string }) {
  return (
    <div>
      {section === "tags" ? (
        <Catalogue kind="tag" />
      ) : section === "policies" ? (
        <Catalogue kind="policy" />
      ) : section === "tag-flow" ? (
        <TagFlow />
      ) : section === "defaults" ? (
        <Defaults />
      ) : (
        <>
          <ViewHeader title="Notifications" />
          <EmptyState
            title="Workflow notifications"
            description="Manage notifications in trigger options."
            action={
              <Link to="/triggers" className="tab-pill">
                Open triggers
              </Link>
            }
          />
        </>
      )}
    </div>
  );
}
function TagFlow() {
  const { workspace } = useProductWorkspace(),
    config = useConfiguration();
  const query = useProductQuery(["tag-flow"], () =>
    client.automation.tagFlow({ organisationId: workspace.organisation.id }),
  );
  if (query.isPending) return <PageLoading label="Loading tag flow" />;
  if (query.isError)
    return (
      <QueryFailure error={query.error} onRetry={() => void query.refetch()} />
    );
  return (
    <section>
      <ViewHeader title="Tag flow" />
      <div className="configuration-list">
        {query.data.map((row) => (
          <article className="tag-flow-row" key={row.tagId}>
            <h2>
              {(() => {
                const tag = config.data?.items.find((v) => v.id === row.tagId);
                return tag
                  ? tagDisplayName(tag, config.data?.items ?? [])
                  : "Tag";
              })()}
            </h2>
            <p className="product-note">
              {row.producers.length
                ? row.producers
                    .map(
                      (v) =>
                        `${v.name} ${v.effect === "add" ? "adds" : "removes"}`,
                    )
                    .join(" · ")
                : "No producers"}
            </p>
            <p className="product-note">
              {row.consumers.length
                ? `Triggers: ${row.consumers.map((v) => v.name).join(", ")}`
                : "No reacting triggers"}
            </p>
            {row.warnings.map((v) => (
              <p role="status" className="form-error" key={v}>
                {v}
              </p>
            ))}
          </article>
        ))}
      </div>
    </section>
  );
}
function Defaults() {
  const query = useConfiguration(),
    command = useCommand(),
    { workspace } = useProductWorkspace(),
    [confirm, setConfirm] = useState(false);
  if (query.isPending) return <PageLoading label="Loading defaults" />;
  if (query.isError)
    return (
      <QueryFailure error={query.error} onRetry={() => void query.refetch()} />
    );
  const templates = query.data.items.filter((v) => v.templateKey);
  return (
    <section>
      <ViewHeader title="Editable defaults" />
      <div className="product-content">
        <p>
          Restore template configuration. Issues, history, and user-created
          automation are retained.
        </p>
        <Button
          variant="outline"
          disabled={workspace.role !== "owner" || command.pending}
          onClick={() => setConfirm(true)}
        >
          Reset to defaults
        </Button>
        <CommandError error={command.error} />
      </div>
      {confirm && (
        <ConfirmDialog
          title="Reset template configuration?"
          description="Issues, history, and user-created automation are retained."
          confirmLabel="Replace template definitions"
          pending={command.pending}
          onClose={() => setConfirm(false)}
          onConfirm={() =>
            void command
              .run(
                `reset:${JSON.stringify(templates.map((v) => v.revision))}`,
                (idempotencyKey) =>
                  client.automation.resetDefaults({
                    organisationId: workspace.organisation.id,
                    expectedRevisions: templates.map((v) => ({
                      id: v.id,
                      revision: v.revision,
                    })),
                    confirmed: true,
                    idempotencyKey,
                  }),
              )
              .then((result) => {
                if (result) setConfirm(false);
              })
          }
        >
          <p>These definitions will be replaced:</p>
          <ul className="reset-definitions">
            {templates.map((v) => (
              <li key={v.id}>
                {tagDisplayName(v, query.data.items)}
                <small>{v.definition.kind.replaceAll("_", " ")}</small>
              </li>
            ))}
          </ul>
          <CommandError error={command.error} />
        </ConfirmDialog>
      )}
    </section>
  );
}
