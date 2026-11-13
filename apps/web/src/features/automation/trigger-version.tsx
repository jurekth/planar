import { Button } from "@newfront/ui/components/button";
import { useQuery } from "@tanstack/react-query";
import { Select } from "@newfront/ui/components/select";
import { useProductWorkspace } from "@/features/workspace";
import { client } from "@/utils/orpc";
import type { TriggerDefinition } from "@newfront/domain";
export function TriggerVersion({
  value,
  onChange,
}: {
  value: TriggerDefinition;
  onChange: (v: TriggerDefinition) => void;
}) {
  const { identity, workspace } = useProductWorkspace();
  const query = useQuery({
    queryKey: [
      "account",
      identity.id,
      workspace.organisation.id,
      "product",
      "versions",
      value.workflowId,
    ],
    enabled: !!value.workflowId,
    queryFn: () =>
      client.automation.history({
        organisationId: workspace.organisation.id,
        id: value.workflowId,
      }),
    retry: false,
  });
  return (
    <label>
      Workflow version
      <Select
        aria-label="Workflow version"
        value={value.versionId ?? ""}
        disabled={!value.workflowId || query.isPending}
        options={[
          { value: "", label: "Follow latest published" },
          ...(query.data ?? []).map((v) => ({
            value: v.id,
            label: `Version ${v.number}`,
          })),
        ]}
        onValueChange={(v) => onChange({ ...value, versionId: v || null })}
      />
      {query.isError && (
        <span role="alert">
          Could not load versions.{" "}
          <Button
            variant="plain"
            type="button"
            onClick={() => void query.refetch()}
          >
            Retry
          </Button>
        </span>
      )}
    </label>
  );
}
