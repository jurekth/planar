import { publishDefaultVersions } from "../automation/defaults";
import { ConfigurationSchema } from "@newfront/domain";
import { configuration } from "@newfront/db/schema/automation";
import { defaultConfiguration } from "../automation/templates";
import { user } from "@newfront/db/schema/auth";
import { workspaceAccess } from "../../lib/workspace-access";
import { command } from "../../lib/product-store";
import { ProductError } from "../../lib/authorization";
import type { MembershipRole } from "@newfront/domain";
import {
  withActorLock,
  replayCommand,
  recordCommand,
  recordEvent,
} from "../../lib/commands";
import { and, eq, sql } from "drizzle-orm";
import type { Db, Transaction } from "@newfront/db";
import { organisation, membership } from "@newfront/db/schema/workspace";
import {
  OrganisationIdSchema,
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
      return rows.map((row) => ({
        organisation: {
          id: OrganisationIdSchema.parse(row.id),
          name: row.name,
        },
        role: row.role,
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
      }),
    async create(input: CreateWorkspace): Promise<OrganisationId> {
      const organisationId = OrganisationIdSchema.parse(crypto.randomUUID());
      await tx
        .insert(organisation)
        .values({ id: organisationId, name: input.organisationName });
      await tx
        .insert(membership)
        .values({ userId: actorId, organisationId, role: "owner" });
      await tx.insert(configuration).values(
        defaultConfiguration(actorId).map((entry) => ({
          ...entry,
          organisationId,
        })),
      );
      await publishDefaultVersions(
        tx,
        actorId,
        organisationId,
        (
          await tx
            .select()
            .from(configuration)
            .where(eq(configuration.organisationId, organisationId))
        ).map((v) => ConfigurationSchema.parse(v)),
      );
      await recordCommand(
        tx,
        actorId,
        "workspace.create",
        input.idempotencyKey,
        { organisationName: input.organisationName },
        { organisationId },
      );
      await recordEvent(tx, actorId, organisationId, "workspace.created", {
        organisationId,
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
  async members(actorId: UserId, organisationId: OrganisationId) {
    await workspaceAccess(this.db, actorId, organisationId);
    return (
      await this.db
        .select({
          userId: membership.userId,
          name: user.name,
          email: user.email,
          role: membership.role,
        })
        .from(membership)
        .innerJoin(user, eq(user.id, membership.userId))
        .where(eq(membership.organisationId, organisationId))
        .orderBy(user.name)
    ).map((row) => ({ ...row, userId: row.userId as UserId }));
  }
  private admin<
    T extends { organisationId: OrganisationId; idempotencyKey: string },
  >(
    actorId: UserId,
    input: T,
    kind: string,
    run: (tx: Transaction) => Promise<void>,
  ) {
    return command(this.db, actorId, input.idempotencyKey, async (tx) => {
      await tx
        .select()
        .from(organisation)
        .where(eq(organisation.id, input.organisationId))
        .for("update");
      const access = await workspaceAccess(
        tx,
        actorId,
        input.organisationId,
        true,
      );
      if (access.role !== "owner") throw new ProductError("FORBIDDEN");
      const { idempotencyKey, ...request } = input;
      if (await replayCommand(tx, actorId, kind, idempotencyKey, request))
        return;
      await run(tx);
      await recordCommand(tx, actorId, kind, idempotencyKey, request, {});
      await recordEvent(tx, actorId, input.organisationId, kind, request);
    });
  }
  async rename(
    actorId: UserId,
    input: {
      organisationId: OrganisationId;
      name: string;
      idempotencyKey: string;
    },
  ) {
    await this.admin(actorId, input, "workspace.renamed", async (tx) => {
      await tx
        .update(organisation)
        .set({ name: input.name })
        .where(eq(organisation.id, input.organisationId));
    });
    const value = (await this.memberships(actorId)).find(
      (row) => row.organisation.id === input.organisationId,
    );
    if (!value) throw new ProductError("FORBIDDEN");
    return value;
  }
  private async protectOwner(
    tx: Transaction,
    organisationId: OrganisationId,
    userId: string,
    nextRole?: MembershipRole,
  ) {
    const rows = await tx
      .select()
      .from(membership)
      .where(eq(membership.organisationId, organisationId));
    if (
      rows.find((row) => row.userId === userId)?.role === "owner" &&
      nextRole !== "owner" &&
      rows.filter((row) => row.role === "owner").length === 1
    )
      throw new ProductError("CONFLICT");
  }
  setMember(
    actorId: UserId,
    input: {
      organisationId: OrganisationId;
      email: string;
      role: MembershipRole;
      idempotencyKey: string;
    },
  ) {
    return this.admin(
      actorId,
      input,
      "workspace.member.updated",
      async (tx) => {
        const [account] = await tx
          .select()
          .from(user)
          .where(sql`lower(${user.email}) = ${input.email.toLowerCase()}`);
        if (!account) throw new ProductError("CONFLICT");
        await this.protectOwner(
          tx,
          input.organisationId,
          account.id,
          input.role,
        );
        await tx
          .insert(membership)
          .values({
            userId: account.id,
            organisationId: input.organisationId,
            role: input.role,
          })
          .onConflictDoUpdate({
            target: [membership.userId, membership.organisationId],
            set: { role: input.role },
          });
      },
    );
  }
  removeMember(
    actorId: UserId,
    input: {
      organisationId: OrganisationId;
      userId: UserId;
      idempotencyKey: string;
    },
  ) {
    return this.admin(
      actorId,
      input,
      "workspace.member.removed",
      async (tx) => {
        await this.protectOwner(tx, input.organisationId, input.userId);
        await tx
          .delete(membership)
          .where(
            and(
              eq(membership.organisationId, input.organisationId),
              eq(membership.userId, input.userId),
            ),
          );
      },
    );
  }
}
