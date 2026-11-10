import { z } from "zod";

export const GitAccessScopeSchema = z.enum(["read", "initialise", "branches"]);
export type GitAccessScope = z.infer<typeof GitAccessScopeSchema>;
