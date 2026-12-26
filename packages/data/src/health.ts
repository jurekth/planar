import { scoreReadings } from "@newfront/domain";
import { useQuery } from "@tanstack/react-query";
import { client, orpc } from "./orpc";
import { useProductWorkspace } from "./workspace";

export const withScores = (
  data: Awaited<ReturnType<typeof client.health.list>>,
) => ({
  ...data,
  readings: scoreReadings(data.readings),
});

/** Readings with their scores, oldest first. */
export function useHealth() {
  const { workspaceId } = useProductWorkspace();
  return useQuery(
    orpc.health.list.queryOptions({
      input: { workspaceId },
      select: withScores,
    }),
  );
}
