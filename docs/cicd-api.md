# CI/CD API

The `cicd` oRPC namespace stores workspace-owned pipeline and deployment environment configuration. Apply the database migrations with `bun run db:migrate` before using it. The shared contract lives in `packages/api/src/routers/cicd.ts`; definitions and capability responses live in `packages/domain/src/cicd.ts`.

All calls require an authenticated workspace member and `organisationId`. Viewers may read; members and owners may save, delete, and request execution. Repository and environment references must belong to that workspace. An environment is an optional workspace resource, not a project or repository ownership boundary.

| Procedure     | Additional input                                                   | Result                                                                               |
| ------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| `cicd.list`   | None                                                               | Saved `items` and explicit execution, artifact, log, and infrastructure availability |
| `cicd.get`    | `id`                                                               | Saved pipeline or environment                                                        |
| `cicd.save`   | `id`, `expectedRevision`, `idempotencyKey`, `definition`           | Saved configuration with its new revision                                            |
| `cicd.remove` | `id`, `expectedRevision`, `idempotencyKey`                         | `deleted`, or `blocked` with referencing pipelines                                   |
| `cicd.start`  | Pipeline `id`, `expectedRevision`, immutable `commitId`            | Execution unavailable                                                                |
| `cicd.deploy` | Same as start, plus `environmentId`, `expectedEnvironmentRevision` | Execution unavailable                                                                |

For saves, supply a caller-generated UUID and `expectedRevision: 0` to create. Updates use the last saved revision. Resource kinds cannot change. Every successful save increments the revision. Saves and deletions commit their audit/outbox records and idempotency receipt atomically. Retrying a successful mutation with the same key and request returns its original result; reusing that key for a different request conflicts. A blocked deletion has no effect and may be retried after removing its dependencies. Stale revisions return `CONFLICT`; missing resources return `NOT_FOUND`.

Create an environment before referencing it in a pipeline:

```ts
await client.cicd.save({
  organisationId,
  id: environmentId,
  expectedRevision: 0,
  idempotencyKey: crypto.randomUUID(),
  definition: {
    kind: "environment",
    name: "Staging",
    description: "",
  },
});

const pipeline = await client.cicd.save({
  organisationId,
  id: pipelineId,
  expectedRevision: 0,
  idempotencyKey: crypto.randomUUID(),
  definition: {
    kind: "pipeline",
    name: "Verify and deploy",
    description: "",
    repositoryId,
    steps: [
      {
        id: crypto.randomUUID(),
        kind: "build",
        name: "Build",
        command: "bun run build",
        timeoutSeconds: 600,
      },
      {
        id: crypto.randomUUID(),
        kind: "check",
        name: "Lint",
        command: "bun run lint",
        timeoutSeconds: 300,
      },
      {
        id: crypto.randomUUID(),
        kind: "deploy",
        name: "Deploy",
        environmentId,
      },
    ],
  },
});

await client.cicd.start({
  organisationId,
  id: pipeline.id,
  expectedRevision: pipeline.revision,
  commitId, // full lowercase 40-character Git object ID
});
// { kind: "unavailable", reason: "execution_not_implemented" }
```

Steps are an ordered, fail-fast configuration: build and check steps declare commands and timeouts; deploy steps reference an environment. These are stored declarations, never shell commands run by the API. There is no parallel job graph or temporary executor. Deployment requests must name an environment included in the pipeline and match its current configuration revision. Requests validate membership, write access, current configuration revisions, and workspace references before returning unavailable. Commit IDs are syntax-validated; existence, ancestry, build results, artifact provenance, and deployment eligibility cannot be attested without execution and are not reported as verified.

`cicd.list` reports separate unavailable reasons: `execution_not_implemented`, `artifact_storage_not_implemented`, `execution_logs_not_implemented`, and `infrastructure_not_implemented`. No placeholder command creates runs, deployments, VMs, artifact metadata, log entries, endpoints, credentials, or fabricated success. There are no artifact upload/download URLs or provisioning calls. No secrets should be stored in command strings or descriptions; secret storage is not implemented.

Repository push scheduling and CI pass/fail event dispatch remain deferred with the existing workflow runtime. Saved CI/CD configuration does not activate triggers or schedule executions. Future orchestration must pin configuration and environment revisions and recheck deployment authorization, approvals, checks, and revision integrity before any external effect.

## Frontend

Open **Automation → CI/CD** (`/cicd`) for the pipeline list. Pipelines open an ordered editor for build, check, and deployment steps. Steps support keyboard-accessible reordering and deletion; unsaved edits block navigation. Saving uses the displayed revision and preserves edits on failure. Environment configuration lives at `/cicd/environments`; referenced environments return a list of pipelines when deletion is blocked. The workspace command palette also links to both views.

Run and Deploy dialogs submit an immutable commit SHA and current configuration revisions to the placeholder API. They explicitly report that no run or deployment started. The editor exposes execution, artifact, log, and infrastructure availability without fabricated history or outputs. Viewers can inspect configuration but cannot save, delete, run, or deploy.

Live inspection of Linear and browser verification of this frontend were blocked: Chrome MCP could not attach to the running Work profile, and the user could not enable remote debugging during implementation. The UI reuses the established app sidebar, collection toolbar, row menus, fields, dialogs, typography, and color tokens. No claim of verified Linear fidelity or browser-verified interaction is made. Existing product design references are recorded in `docs/design-polish/README.md`: Linear Workspace → Projects/Views for collections and SME-9 issue detail for breadcrumb/secondary action hierarchy. Those screens were not re-inspected for this change.
