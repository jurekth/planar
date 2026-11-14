/** Link builders owned by the repository page; the Markdown renderer only resolves relative paths. */
export type RepositoryLinks = {
  file: (path: string) => string;
  raw: (path: string) => string;
};
