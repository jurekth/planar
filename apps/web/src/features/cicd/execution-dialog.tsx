import { useState } from "react";
import { CommitIdSchema, type CiCdConfiguration } from "@newfront/domain";
import {
  Dialog,
  DialogBody,
  DialogFooter,
  DialogForm,
  DialogProperties,
} from "@newfront/ui/components/dialog";
import { PropertyChip } from "@newfront/ui/components/property-chip";
import { Button } from "@newfront/ui/components/button";
import { Input } from "@newfront/ui/components/input";
import { InfoIcon, ServerIcon } from "@newfront/ui/components/icons";
import { useCommand } from "@/features/work/data";
import { useProductWorkspace } from "@/features/workspace";
import { CommandError } from "@/features/work/shared";
import { client } from "@/utils/orpc";
export function ExecutionDialog({
  item,
  environments,
  environmentId,
  onClose,
}: {
  item: CiCdConfiguration;
  environments: CiCdConfiguration[];
  environmentId?: string;
  onClose: () => void;
}) {
  const [commit, setCommit] = useState(""),
    [error, setError] = useState(""),
    [unavailable, setUnavailable] = useState(false);
  const command = useCommand(),
    { workspace } = useProductWorkspace();
  const environment = environments.find((item) => item.id === environmentId);
  const title = environmentId ? "Deploy" : "Run pipeline";
  return (
    <Dialog
      variant="compose"
      context={item.definition.name}
      title={title}
      onClose={onClose}
    >
      <DialogForm
        onSubmit={(event) => {
          event.preventDefault();
          setError("");
          const parsed = CommitIdSchema.safeParse(commit.trim());
          if (!parsed.success) {
            setError("Enter a full 40-character lowercase commit SHA.");
            return;
          }
          if (environmentId && !environment) {
            setError(
              "This environment is no longer available. Close this dialog and refresh.",
            );
            return;
          }
          void command
            .run(
              `cicd-execute:${item.id}:${item.revision}:${parsed.data}:${environmentId ?? ""}`,
              () => {
                const input = {
                  organisationId: workspace.organisation.id,
                  id: item.id,
                  expectedRevision: item.revision,
                  commitId: parsed.data,
                };
                return environment
                  ? client.cicd.deploy({
                      ...input,
                      environmentId: environment.id,
                      expectedEnvironmentRevision: environment.revision,
                    })
                  : client.cicd.start(input);
              },
            )
            .then((result) => {
              if (result?.kind === "unavailable") setUnavailable(true);
            });
        }}
      >
        <DialogBody>
          <Input
            variant="title"
            data-autofocus
            required
            className="cicd-command"
            aria-label="Commit SHA"
            placeholder="Commit SHA"
            value={commit}
            disabled={command.pending}
            maxLength={40}
            spellCheck={false}
            onChange={(e) => {
              setCommit(e.target.value);
              setUnavailable(false);
            }}
          />
          <CommandError error={error || command.error} />
          {unavailable && (
            <div role="status" className="cicd-unavailable">
              <InfoIcon size={16} />
              <span>
                {environmentId
                  ? "Deployment is unavailable. No deployment was started."
                  : "Pipeline execution is unavailable. No run was started."}
              </span>
            </div>
          )}
        </DialogBody>
        {environment && (
          <DialogProperties>
            <PropertyChip icon={<ServerIcon />} disabled>
              {environment.definition.name}
            </PropertyChip>
          </DialogProperties>
        )}
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={
              command.pending || unavailable || workspace.role === "viewer"
            }
          >
            {command.pending ? "Checking…" : title}
          </Button>
        </DialogFooter>
      </DialogForm>
    </Dialog>
  );
}
