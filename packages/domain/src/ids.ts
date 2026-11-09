import { z } from "zod";

export const UserIdSchema = z.string().min(1).max(128).brand("UserId");
export type UserId = z.infer<typeof UserIdSchema>;
export const OrganisationIdSchema = z
  .uuid()
  .toLowerCase()
  .brand("OrganisationId");
export type OrganisationId = z.infer<typeof OrganisationIdSchema>;
export const TeamIdSchema = z.uuid().toLowerCase().brand("TeamId");
export type TeamId = z.infer<typeof TeamIdSchema>;

export const RepositoryIdSchema = z.uuid().toLowerCase().brand("RepositoryId");
export type RepositoryId = z.infer<typeof RepositoryIdSchema>;
export const StorageNodeIdSchema = z
  .uuid()
  .toLowerCase()
  .brand("StorageNodeId");
export type StorageNodeId = z.infer<typeof StorageNodeIdSchema>;
