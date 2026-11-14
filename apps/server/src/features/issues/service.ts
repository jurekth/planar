import {
  CreateIssueSchema,
  UpdateIssueSchema,
  AddIssueCommentSchema,
  SetIssueTagsSchema,
  type SetIssueTags,
  type CreateIssue,
  type UpdateIssue,
  type AddIssueComment,
  type IssueId,
} from "@newfront/domain";
import { requireActor, type Actor } from "../../lib/authorization";
import type { IssueRepository } from "./repository";

export class IssueService {
  constructor(private readonly repository: IssueRepository) {}
  async list(
    actor: Actor | null,
    input: Parameters<IssueRepository["list"]>[1],
  ) {
    const identity = requireActor(actor);
    return {
      identityId: identity.id,
      items: await this.repository.list(identity.id, input),
    };
  }
  async get(actor: Actor | null, issueId: IssueId) {
    const identity = requireActor(actor);
    return {
      identityId: identity.id,
      ...(await this.repository.detail(identity.id, issueId)),
    };
  }
  create(actor: Actor | null, input: CreateIssue) {
    return this.repository.create(
      requireActor(actor).id,
      CreateIssueSchema.parse(input),
    );
  }
  update(actor: Actor | null, input: UpdateIssue) {
    return this.repository.update(
      requireActor(actor).id,
      UpdateIssueSchema.parse(input),
    );
  }
  comment(actor: Actor | null, input: AddIssueComment) {
    return this.repository.addComment(
      requireActor(actor).id,
      AddIssueCommentSchema.parse(input),
    );
  }
  setTags(actor: Actor | null, input: SetIssueTags) {
    return this.repository.setTags(
      requireActor(actor).id,
      SetIssueTagsSchema.parse(input),
    );
  }
}
