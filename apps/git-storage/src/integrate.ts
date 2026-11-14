import { CommitIdSchema, DEFAULT_BRANCH } from "@newfront/domain";
import {
  integrateRepositoryInput,
  integrateRepositoryOutput,
  type IntegrateRepositoryInput,
} from "@newfront/git";
type RunGit = (args: string[], input?: string) => Promise<string>;
function missing(error: unknown) {
  return error instanceof Error && "code" in error && error.code === 1;
}
/** Main and its idempotency receipt move in one Git ref transaction. The receipt
 * is a blob containing the admitted intent, so a lost acknowledgement is safe
 * even after another accepted change has advanced main. */
export async function integrateRepository(
  value: IntegrateRepositoryInput,
  run: RunGit,
) {
  const input = integrateRepositoryInput.parse(value),
    receipt = `refs/ayumi/integrations/${input.operationId}`,
    main = `refs/heads/${DEFAULT_BRANCH}`;
  let recorded: string | undefined;
  try {
    recorded = (
      await run(["rev-parse", "--verify", "--quiet", receipt])
    ).trim();
  } catch (error) {
    if (!missing(error)) throw error;
  }
  if (recorded) {
    const prior = integrateRepositoryInput.parse(
      JSON.parse(
        await run(["cat-file", "blob", CommitIdSchema.parse(recorded)]),
      ),
    );
    if (JSON.stringify(prior) !== JSON.stringify(input))
      throw new Error("Integration operation ID reused for different intent");
    return integrateRepositoryOutput.parse({
      ...input,
      outcome: { status: "applied" },
    });
  }
  const head = (await run(["rev-parse", "--verify", main])).trim();
  if (head !== input.baseRevision)
    return integrateRepositoryOutput.parse({
      ...input,
      outcome: { status: "conflict", reason: "base_changed" },
    });
  const candidateType = (
    await run(
      ["cat-file", "--batch-check=%(objecttype)"],
      `${input.revision}\n`,
    )
  ).trim();
  if (candidateType !== "commit")
    return integrateRepositoryOutput.parse({
      ...input,
      outcome: { status: "conflict", reason: "candidate_missing" },
    });
  try {
    await run([
      "merge-base",
      "--is-ancestor",
      input.baseRevision,
      input.revision,
    ]);
  } catch (error) {
    if (!missing(error)) throw error;
    return integrateRepositoryOutput.parse({
      ...input,
      outcome: { status: "conflict", reason: "not_fast_forward" },
    });
  }
  const blob = CommitIdSchema.parse(
    (await run(["hash-object", "-w", "--stdin"], JSON.stringify(input))).trim(),
  );
  await run(
    ["update-ref", "--stdin"],
    `start\nupdate ${main} ${input.revision} ${input.baseRevision}\ncreate ${receipt} ${blob}\nprepare\ncommit\n`,
  );
  return integrateRepositoryOutput.parse({
    ...input,
    outcome: { status: "applied" },
  });
}
