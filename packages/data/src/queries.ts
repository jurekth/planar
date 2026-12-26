type Query = {
  data: unknown;
  isError: boolean;
  error: Error | null;
  refetch: () => Promise<unknown>;
};
/** The state of several queries a screen can't do without, as if they were one. */
export function together(...queries: Query[]) {
  const failed = queries.find((query) => query.isError && !query.data);
  return {
    isError: !!failed,
    error: failed?.error ?? null,
    refetch: () => Promise.all(queries.map((query) => query.refetch())),
  };
}
