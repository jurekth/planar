// Opt-in development fixtures. Usage:
//   bun run --cwd apps/server seed:dev <user-email>
//
// Everything written here is labelled "[dev fixture]" and the runs are FABRICATED:
// no execution happened. They exist only so the UI can be reviewed with data in it.
// Re-running removes the previous fixtures for the same workspace first.
import "dotenv/config";
import { and, eq, like, inArray } from "drizzle-orm";
import { createDatabase } from "@newfront/db";
import { user } from "@newfront/db/schema/auth";
import { membership } from "@newfront/db/schema/workspace";
import { configuration } from "@newfront/db/schema/automation";
import { issue, issueTag } from "@newfront/db/schema/issue";
import { seedCicd } from "./seed-dev-cicd";
import { removeFixtureRuns, seedRuns } from "./seed-dev-runs";
import { seedMultiAgentWorkflows } from "./seed-dev-workflows";
import type { IssueStatus } from "@newfront/domain";

const MARK = "[dev fixture]";
const email = process.argv[2];
if (!email) throw new Error("Usage: seed:dev <user-email>");
const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is required");
if (process.env.NODE_ENV === "production")
  throw new Error("Refusing to seed fixtures in production");

const { db, close } = createDatabase(url);
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000);

try {
  const [account] = await db.select().from(user).where(eq(user.email, email));
  if (!account) throw new Error(`No user with email ${email}`);
  const [member] = await db
    .select()
    .from(membership)
    .where(eq(membership.userId, account.id));
  if (!member) throw new Error("User has no workspace");
  const organisationId = member.organisationId;

  await db.transaction(async (tx) => {
    const workflows = await seedMultiAgentWorkflows(tx, { organisationId });
    if (process.argv.includes("--definitions-only")) {
      console.log(
        `Seeded ${workflows.length} multi-agent workflow drafts and their specialist agents. No runs created.`,
      );
      return;
    }
    // Remove previous fixtures. Runs and attempts cascade manually (no ON DELETE).
    const old = await tx
      .select({ id: issue.id })
      .from(issue)
      .where(
        and(
          eq(issue.organisationId, organisationId),
          like(issue.description, `${MARK}%`),
        ),
      );
    const oldIds = old.map((v) => v.id);
    if (oldIds.length) {
      await removeFixtureRuns(tx, oldIds);
      await tx.delete(issueTag).where(inArray(issueTag.issueId, oldIds));
      await tx.delete(issue).where(inArray(issue.id, oldIds));
    }

    const items = await tx
      .select()
      .from(configuration)
      .where(eq(configuration.organisationId, organisationId));
    const tags = items.filter((v) => v.definition.kind === "tag");

    const titles: [string, IssueStatus][] = [
      ["Migrate session storage to Redis", "active"],
      ["Fix flaky checkout test on CI", "active"],
      ["Add rate limiting to public API", "backlog"],
      ["Dark mode contrast audit", "backlog"],
      ["Upgrade to React 19.3", "done"],
      ["Remove legacy billing endpoints", "done"],
      ["Investigate slow dashboard query", "active"],
      ["Prototype voice input", "canceled"],
      ["Document webhook retry policy", "backlog"],
      ["Rotate staging credentials", "done"],
    ];
    const created: { id: string; status: IssueStatus }[] = [];
    for (const [index, [title, status]] of titles.entries()) {
      const id = crypto.randomUUID();
      await tx.insert(issue).values({
        id,
        organisationId,
        status,
        assigneeId: index % 3 === 2 ? null : account.id,
        title,
        description: `${MARK} Example issue for UI review.`,
        acceptanceCriteria: "Behaves as described.",
        createdBy: account.id,
        createdAt: ago(60 * 24 * (titles.length - index)),
        updatedAt: ago(30 * (index + 1)),
      });
      const chosen = tags.filter((_, i) => (i + index) % 3 === 0).slice(0, 2);
      for (const tag of chosen)
        await tx
          .insert(issueTag)
          .values({
            issueId: id,
            organisationId,
            tagId: tag.id,
            exclusiveGroupId:
              tag.definition.kind === "tag" ? tag.definition.groupId : null,
          })
          .onConflictDoNothing();
      created.push({ id, status });
    }

    const runCount = await seedRuns(tx, {
      organisationId,
      actorId: account.id,
      issues: created,
      triggerIds: items
        .filter((v) => v.definition.kind === "trigger")
        .map((v) => v.id),
    });

    const cicdSummary = process.argv.includes("--workflows-only")
      ? "skipped (workflow-only seed)"
      : await seedCicd(tx, { organisationId });
    console.log(
      `Seeded ${created.length} issues, ${runCount} fabricated runs; CI/CD: ${cicdSummary}`,
    );
  });
} finally {
  await close();
}
