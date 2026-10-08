import type { RepositoryContent } from "@/api/repositories";

export const maxPreviewSize = 512 * 1024;

export function decodeUtf8Content(file: RepositoryContent) {
  if (file.encoding !== "base64" || file.content == null) return null;
  try {
    const bytes = Uint8Array.from(atob(file.content.replace(/\s/g, "")), character => character.charCodeAt(0));
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

export function rawFileUrl(owner: string, repo: string, ref: string, path: string) {
  const filepath = path.split("/").map(encodeURIComponent).join("/");
  return `/api/v1/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/raw/${filepath}?ref=${encodeURIComponent(ref)}`;
}
