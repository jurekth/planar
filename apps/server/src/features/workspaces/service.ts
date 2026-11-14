import {
  CreateWorkspaceSchema,
  type CreateWorkspace,
  type OrganisationId,
} from "@newfront/domain";
import type { Workspace } from "@newfront/api";
import type { WorkspaceRepository } from "./repository";

import {
  requireActor,
  ProductError,
  type Actor,
} from "../../lib/authorization";
import { z } from "zod";
import { OrganisationIdSchema } from "@newfront/domain";
const creationResult = z.object({
  organisationId: OrganisationIdSchema,
});

function accessibleWorkspace(workspaces: Workspace[], organisationId: string) {
  const workspace = workspaces.find(
    (w) => w.organisation.id === organisationId,
  );
  if (!workspace) throw new ProductError("FORBIDDEN");
  return workspace;
}

export class WorkspaceService {
  constructor(private readonly repository: WorkspaceRepository) {}

  async bootstrap(actor: Actor | null) {
    const identity = requireActor(actor);
    return {
      identity,
      memberships: await this.repository.memberships(identity.id),
    };
  }

  async get(actor: Actor | null, organisationId: OrganisationId) {
    const identity = requireActor(actor);
    return accessibleWorkspace(
      await this.repository.memberships(identity.id),
      organisationId,
    );
  }

  async create(actor: Actor | null, request: CreateWorkspace) {
    const identity = requireActor(actor);
    const input = CreateWorkspaceSchema.parse(request);
    return this.repository.withActorLock(identity.id, async (store) => {
      const prior = await store.priorCreation(input);
      const memberships = await store.memberships();
      if (prior !== undefined) {
        // A replay never grants access that has since been revoked.
        return accessibleWorkspace(
          memberships,
          creationResult.parse(prior).organisationId,
        );
      }
      const organisationId = await store.create(input);
      return accessibleWorkspace(await store.memberships(), organisationId);
    });
  }
  members(actor: Actor | null, organisationId: OrganisationId) {
    return this.repository.members(requireActor(actor).id, organisationId);
  }
  rename(
    actor: Actor | null,
    input: Parameters<WorkspaceRepository["rename"]>[1],
  ) {
    return this.repository.rename(requireActor(actor).id, input);
  }
  setMember(
    actor: Actor | null,
    input: Parameters<WorkspaceRepository["setMember"]>[1],
  ) {
    return this.repository.setMember(requireActor(actor).id, input);
  }
  removeMember(
    actor: Actor | null,
    input: Parameters<WorkspaceRepository["removeMember"]>[1],
  ) {
    return this.repository.removeMember(requireActor(actor).id, input);
  }
}
