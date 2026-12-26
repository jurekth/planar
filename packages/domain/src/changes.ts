import { z } from "zod";

/**
 * A write to something kept with a version: it replaces the version the writer
 * saw, so nobody's change is overwritten unseen.
 */
export const changeOf = <Content extends z.ZodType>(content: Content) =>
  z.object({
    id: z.uuid(),
    /** The version being replaced, or null for something new. */
    previous: z.uuid().nullable(),
    /** Names this write, so retrying one that was applied succeeds. */
    version: z.uuid(),
    /** Null deletes it. */
    next: content.nullable(),
  });
export type ContentChange<Content> = {
  id: string;
  previous: string | null;
  version: string;
  next: Content | null;
};
