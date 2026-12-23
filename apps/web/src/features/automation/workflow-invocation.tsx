import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@newfront/ui/components/button";
import {
  workflowParameters,
  workflowValuesProblems,
  type WorkflowValue,
  type Configuration,
  type WorkflowVersion,
} from "@newfront/domain";
import { useProductWorkspace } from "@/features/workspace";
import {
  useCommand,
  useConfiguration,
  useIssues,
  useOverview,
} from "@/features/work/data";
import { CommandError } from "@/features/work/shared";
import { client } from "@/utils/orpc";
import { Field } from "./fields";
import {
  emptyWorkflowValue,
  WorkflowValueField,
  type WorkflowResources,
} from "./workflow-value-field";

export function WorkflowInvocation({
  item,
  issueId,
  disabled = false,
}: {
  item: Configuration;
  issueId: string | null;
  disabled?: boolean;
}) {
  const { identity, workspace } = useProductWorkspace(),
    d = item.definition;
  const workflowId =
    d.kind === "workflow"
      ? item.id
      : d.kind === "trigger"
        ? d.workflowId
        : null;
  const versions = useQuery({
    queryKey: [
      "account",
      identity.id,
      workspace.organisation.id,
      "product",
      "invocation-versions",
      workflowId,
    ],
    enabled: !!workflowId,
    queryFn: () =>
      client.automation.history({
        organisationId: workspace.organisation.id,
        id: workflowId!,
      }),
    retry: false,
  });
  if (!workflowId) return <p className="wf-muted">Choose a workflow.</p>;
  if (versions.isPending)
    return <p className="wf-muted">Loading published version…</p>;
  if (versions.isError)
    return (
      <p role="alert">
        Could not load published versions.{" "}
        <Button variant="plain" onClick={() => void versions.refetch()}>
          Retry
        </Button>
      </p>
    );
  const version =
    d.kind === "trigger" && d.versionId
      ? versions.data.find((v) => v.id === d.versionId)
      : versions.data[0];
  if (!version)
    return (
      <p className="wf-muted">
        No published version.{" "}
        <Link to="/workflows/$workflowId" params={{ workflowId }}>
          Open workflow
        </Link>
      </p>
    );
  return (
    <InvocationForm
      key={version.id}
      item={item}
      issueId={issueId}
      version={version}
      disabled={disabled}
    />
  );
}
function InvocationForm({
  item,
  issueId,
  version,
  disabled,
}: {
  item: Configuration;
  issueId: string | null;
  version: WorkflowVersion;
  disabled: boolean;
}) {
  const { workspace } = useProductWorkspace(),
    command = useCommand();
  const configuration = useConfiguration(),
    issues = useIssues(),
    overview = useOverview();
  const fields = workflowParameters(version.definition.graph);
  const [parameters, setParameters] = useState<Record<string, WorkflowValue>>(
    () =>
      Object.fromEntries(
        fields.map((field) => [
          field.name,
          field.type === "issue" && issueId
            ? { kind: "issue", id: issueId }
            : emptyWorkflowValue(field.type),
        ]),
      ),
  );
  const [unavailable, setUnavailable] = useState<
    "execution_disabled" | "worker_unreachable" | null
  >(null);
  const navigate = useNavigate(),
    cache = useQueryClient(),
    invalidate = () =>
      cache.invalidateQueries({
        predicate: (q) => q.queryKey.includes("overview"),
      });
  const resources: WorkflowResources = {
    issue: (issues.data?.items ?? []).map((i) => ({
      value: i.id,
      label: i.title,
    })),
    project: (configuration.data?.items ?? [])
      .filter((i) => i.definition.kind === "project")
      .map((i) => ({ value: i.id, label: i.definition.name })),
    agent: (configuration.data?.items ?? [])
      .filter((i) => i.definition.kind === "agent")
      .map((i) => ({ value: i.id, label: i.definition.name })),
    repository: (overview.data?.repositories ?? []).map((i) => ({
      value: i.id,
      label: i.name,
    })),
    // Code changes arrive with the PR stage; none can be chosen yet.
    code_change: [],
  };
  const problems = workflowValuesProblems(fields, parameters, "identity");
  return (
    <div className="wf-sim-invoke">
      {fields.map((parameter) => (
        <Field key={parameter.name} label={parameter.name}>
          <WorkflowValueField
            label={`Input ${parameter.name}`}
            type={parameter.type}
            value={
              parameters[parameter.name] ?? emptyWorkflowValue(parameter.type)
            }
            onChange={(value) =>
              setParameters({ ...parameters, [parameter.name]: value })
            }
            resources={resources}
            disabled={disabled || command.pending}
          />
        </Field>
      ))}
      {(configuration.isError || issues.isError || overview.isError) && (
        <p className="form-error" role="alert">
          Could not load workspace resources.{" "}
          <Button
            variant="plain"
            onClick={() => {
              void configuration.refetch();
              void issues.refetch();
              void overview.refetch();
            }}
          >
            Retry
          </Button>
        </p>
      )}
      <div className="wf-sim-actions">
        <Button
          disabled={
            disabled ||
            command.pending ||
            workspace.role === "viewer" ||
            (item.definition.kind === "trigger" &&
              item.definition.target.kind === "event_issue" &&
              !issueId) ||
            problems.length > 0
          }
          onClick={() =>
            void command.run(
              `invoke:${version.id}:${issueId}:${JSON.stringify(parameters)}`,
              async () => {
                const response = await client.execution.start({
                  organisationId: workspace.organisation.id,
                  id: item.id,
                  expectedVersionId: version.id,
                  issueId,
                  parameters,
                });
                if (response.kind === "admitted") {
                  await invalidate();
                  void navigate({
                    to: "/runs/$runId",
                    params: { runId: response.runId },
                  });
                } else setUnavailable(response.reason);
                return response;
              },
            )
          }
        >
          {item.definition.kind === "trigger" ? "Run now" : "Run workflow"}
        </Button>
        {unavailable && (
          <p className="wf-muted" role="status">
            {unavailable === "worker_unreachable"
              ? "Not started: no execution worker is running."
              : "Not started: execution is turned off."}
          </p>
        )}
      </div>
      <CommandError error={command.error} />
    </div>
  );
}
