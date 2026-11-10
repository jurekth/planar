import { z } from "zod";
import {
  RepositoryIdSchema,
  StorageNodeIdSchema,
  GitAccessScopeSchema,
} from "@newfront/domain";

// The first supported template is small. Larger repositories need explicit
// admission limits and streaming rather than unbounded buffers in the API.
export const GIT_HTTP_REQUEST_LIMIT = 16 * 1024 * 1024;
export const GIT_HTTP_RESPONSE_LIMIT = 64 * 1024 * 1024;
export const gitHttpOperationSchema = z.enum([
  "advertise-upload",
  "upload",
  "advertise-receive",
  "receive",
]);
export const gitHttpOptionsSchema = z.object({
  encoding: z.enum(["identity", "gzip"]).default("identity"),
  protocol: z
    .enum(["version=0", "version=1", "version=2"])
    .default("version=0"),
});
export type GitHttpOptions = z.infer<typeof gitHttpOptionsSchema>;
export const gitHttpAddressSchema = gitHttpOptionsSchema.extend({
  repoId: RepositoryIdSchema,
  nodeId: StorageNodeIdSchema,
  operation: gitHttpOperationSchema,
  access: GitAccessScopeSchema,
});
export type GitHttpOperation = z.infer<typeof gitHttpOperationSchema>;
export type GitHttpAccess = z.infer<typeof GitAccessScopeSchema>;
export type GitHttpRequest = Partial<GitHttpOptions> & {
  operation: GitHttpOperation;
  access: GitHttpAccess;
  body: Uint8Array;
};
export type GitHttpResponse = {
  status: number;
  contentType: string;
  body: Uint8Array;
};
export interface GitHttpStorage {
  httpRepository(
    repoId: z.infer<typeof RepositoryIdSchema>,
    request: GitHttpRequest,
  ): Promise<GitHttpResponse>;
}

export async function boundedResponseBody(response: Response, limit: number) {
  const reader = response.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) throw new Error("Git HTTP body exceeds limit");
      chunks.push(value);
    }
  } catch (error) {
    await reader.cancel().catch(() => undefined);
    throw error;
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}
