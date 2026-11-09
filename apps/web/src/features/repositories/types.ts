/** Presentation values: fetching, decoding and repository URL ownership stay
 * with the feature adapter rather than the Markdown or source renderer. */
export type RepositoryFile = {
  name: string;
  path: string;
  size: number;
  text: string | null;
};
export type RepositoryLinks = {
  file: (path: string) => string;
  raw: (path: string) => string;
};
export type RepositoryEntry = {
  name: string;
  path: string;
  kind: "directory" | "file" | "symlink";
  size: number;
};
