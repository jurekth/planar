import { Link } from "@tanstack/react-router";
import { EmptyState } from "@newfront/ui/components/presentation";
import { tagDisplayName } from "@/lib/tags";
import { useState } from "react";
import { Button } from "@newfront/ui/components/button";
import { ConfirmDialog } from "@newfront/ui/components/alert-dialog";
import { ViewHeader } from "@/components/view-layout";
import { PageLoading, QueryFailure } from "@/components/page-state";
import {
  SettingsGroup,
  SettingsPage,
  SettingsRow,
  useProductWorkspace,
} from "@/features/workspace";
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
    <>
      {section === "tags" ? (
        <Catalogue kind="tag" breadcrumb="Settings" />
      ) : section === "policies" ? (
        <Catalogue kind="policy" breadcrumb="Settings" />
      ) : section === "tag-flow" ? (
        <TagFlow />
      ) : section === "defaults" ? (
        <Defaults />
      ) : (
        <section>
          <ViewHeader title="Notifications" breadcrumb="Settings" />
          <EmptyState
            title="Workflow notifications"
            description="Manage notifications in trigger options."
            action={
              <Link to="/triggers" className="tab-pill">
                Open triggers
              </Link>
            }
          />
        </section>
      )}
    </>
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
    <SettingsPage title="Tag flow">
      {query.data.length === 0 && (
        <EmptyState
          title="No tag flow yet"
          description="Tags used by triggers and workflows appear here."
        />
      )}
      {query.data.map((row) => {
        const tag = config.data?.items.find((v) => v.id === row.tagId);
        return (
          <SettingsGroup
            key={row.tagId}
            title={tag ? tagDisplayName(tag, config.data?.items ?? []) : "Tag"}
          >
            <SettingsRow
              label="Produced by"
              description={
                row.producers.length
                  ? row.producers
                      .map(
                        (v) =>
                          `${v.name} ${v.effect === "add" ? "adds" : "removes"}`,
                      )
                      .join(" · ")
                  : "No producers"
              }
            />
            <SettingsRow
              label="Triggers"
              description={
                row.consumers.length
                  ? row.consumers.map((v) => v.name).join(", ")
                  : "No reacting triggers"
              }
            />
            {row.warnings.map((v) => (
              <SettingsRow
                key={v}
                label={
                  <span role="status" className="form-error">
                    {v}
                  </span>
                }
              />
            ))}
          </SettingsGroup>
        );
      })}
    </SettingsPage>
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
    <SettingsPage title="Defaults">
      <SettingsGroup title="Template configuration">
        <SettingsRow
          label="Reset to defaults"
          description="Restores template tags, workflows and triggers. Issues, history and your own automation are kept."
        >
          <Button
            variant="secondary"
            disabled={workspace.role !== "owner" || command.pending}
            onClick={() => setConfirm(true)}
          >
            Reset
          </Button>
        </SettingsRow>
      </SettingsGroup>
      <CommandError error={command.error} />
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
    </SettingsPage>
  );
}
