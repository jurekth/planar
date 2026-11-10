import { routeWorkflow } from "./workflow-routing";
import type { WorkflowDefinition } from "@/types/workspace";
import type { GraphDirection } from "./workflow-layout";

self.onmessage = async ({
  data,
}: MessageEvent<{
  definition: WorkflowDefinition;
  direction: GraphDirection;
}>) => {
  try {
    self.postMessage({
      routes: await routeWorkflow(data.definition, data.direction),
    });
  } catch (error) {
    self.postMessage({
      error: error instanceof Error ? error.message : "Routing failed",
    });
  }
};
