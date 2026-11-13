import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Input } from "@newfront/ui/components/input";
import { Select } from "@newfront/ui/components/select";
import { Button } from "@newfront/ui/components/button";
import type { Configuration, WorkflowVersion } from "@newfront/domain";
import { useProductWorkspace } from "@/features/workspace";
import { useCommand } from "@/features/work/data";
import { CommandError } from "@/features/work/shared";
import { client } from "@/utils/orpc";
import { Field } from "./fields";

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
  if (!workflowId) return <p role="alert">Choose a workflow.</p>;
  if (versions.isPending)
    return <p className="product-note">Loading published version…</p>;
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
      <p className="product-note">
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
  const [parameters, setParameters] = useState<
      Record<string, string | number | boolean>
    >(() =>
      Object.fromEntries(
        version.definition.parameters.map((p) => [
          p.name,
          p.type === "number" ? 0 : p.type === "boolean" ? false : "",
        ]),
      ),
    ),
    [unavailable, setUnavailable] = useState(false);
  return (
    <div className="invocation-form product-form">
      {version.definition.parameters.map((parameter) => (
        <Field key={parameter.name} label={parameter.name}>
          {parameter.type === "boolean" ? (
            <Select
              aria-label={`Parameter ${parameter.name}`}
              value={String(parameters[parameter.name])}
              options={[
                { value: "false", label: "False" },
                { value: "true", label: "True" },
              ]}
              onValueChange={(value) =>
                setParameters({
                  ...parameters,
                  [parameter.name]: value === "true",
                })
              }
            />
          ) : (
            <Input
              aria-label={`Parameter ${parameter.name}`}
              type={parameter.type === "number" ? "number" : "text"}
              value={String(parameters[parameter.name] ?? "")}
              maxLength={parameter.type === "string" ? 20000 : undefined}
              onChange={(e) =>
                setParameters({
                  ...parameters,
                  [parameter.name]:
                    parameter.type === "number"
                      ? Number(e.target.value)
                      : e.target.value,
                })
              }
            />
          )}
        </Field>
      ))}
      <Button
        variant="outline"
        disabled={
          disabled || command.pending || workspace.role === "viewer" || !issueId
        }
        onClick={() =>
          void command.run(
            `invoke:${version.id}:${issueId}:${JSON.stringify(parameters)}`,
            async () => {
              const response = await client.automation.invoke({
                organisationId: workspace.organisation.id,
                id: item.id,
                expectedVersionId: version.id,
                issueId,
                parameters,
              });
              setUnavailable(response.kind === "unavailable");
              return response;
            },
          )
        }
      >
        {item.definition.kind === "trigger" ? "Run now" : "Run workflow"}
      </Button>
      {unavailable && (
        <p className="product-note" role="status">
          Workflow execution is unavailable. Your issue and configuration are
          saved.
        </p>
      )}
      <CommandError error={command.error} />
    </div>
  );
}
