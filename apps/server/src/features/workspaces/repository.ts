import {
  withActorLock,
  replayCommand,
  recordCommand,
  recordEvent,
} from "../../lib/commands";
import { and, eq } from "drizzle-orm";
import type { Db, Transaction } from "@newfront/db";
import {
  organisation,
  team,
  membership,
  teamMembership,
} from "@newfront/db/schema/workspace";
import {
  OrganisationIdSchema,
  TeamIdSchema,
  type UserId,
  type OrganisationId,
  type CreateWorkspace,
} from "@newfront/domain";
import type { Workspace } from "@newfront/api";

type Reader = Db | Transaction;

function scope(db: Reader, actorId: UserId) {
  return {
    async memberships(): Promise<Workspace[]> {
      const rows = await db
        .select({
          id: organisation.id,
          name: organisation.name,
          role: membership.role,
        })
        .from(membership)
        .innerJoin(organisation, eq(organisation.id, membership.organisationId))
        .where(eq(membership.userId, actorId))
        .orderBy(organisation.createdAt, organisation.id);
      const teams = await db
        .select({
          id: team.id,
          name: team.name,
          organisationId: team.organisationId,
        })
        .from(teamMembership)
        .innerJoin(
          team,
          and(
            eq(team.id, teamMembership.teamId),
            eq(team.organisationId, teamMembership.organisationId),
          ),
        )
        .where(eq(teamMembership.userId, actorId))
        .orderBy(team.name, team.id);
      return rows.map((row) => ({
        organisation: {
          id: OrganisationIdSchema.parse(row.id),
          name: row.name,
        },
        role: row.role,
        teams: teams
          .filter((t) => t.organisationId === row.id)
          .map((t) => ({ id: TeamIdSchema.parse(t.id), name: t.name })),
      }));
    },
  };
}

function writableScope(tx: Transaction, actorId: UserId) {
  return {
    ...scope(tx, actorId),
    priorCreation: (input: CreateWorkspace) =>
      replayCommand(tx, actorId, "workspace.create", input.idempotencyKey, {
        organisationName: input.organisationName,
        teamName: input.teamName,
      }),
    async create(input: CreateWorkspace): Promise<OrganisationId> {
      const organisationId = OrganisationIdSchema.parse(crypto.randomUUID());
      const teamId = TeamIdSchema.parse(crypto.randomUUID());
      await tx
        .insert(organisation)
        .values({ id: organisationId, name: input.organisationName });
      await tx
        .insert(team)
        .values({ id: teamId, organisationId, name: input.teamName });
      await tx
        .insert(membership)
        .values({ userId: actorId, organisationId, role: "owner" });
      await tx
        .insert(teamMembership)
        .values({ userId: actorId, organisationId, teamId });
      await recordCommand(
        tx,
        actorId,
        "workspace.create",
        input.idempotencyKey,
        { organisationName: input.organisationName, teamName: input.teamName },
        { organisationId, teamId },
      );
      await recordEvent(tx, actorId, organisationId, "workspace.created", {
        organisationId,
        teamId,
      });
      return organisationId;
    },
  };
}
export type WorkspaceTransaction = ReturnType<typeof writableScope>;

export class WorkspaceRepository {
  constructor(private readonly db: Db) {}

  memberships(actorId: UserId) {
    return scope(this.db, actorId).memberships();
  }

  withActorLock<T>(
    actorId: UserId,
    command: (store: WorkspaceTransaction) => Promise<T>,
  ): Promise<T> {
    return withActorLock(this.db, actorId, (tx) =>
      command(writableScope(tx, actorId)),
    );
  }
}
