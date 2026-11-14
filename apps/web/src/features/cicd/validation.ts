import type { ZodError } from "zod";

export function definitionError(error: ZodError): string {
  return error.issues
    .map((issue) => {
      const path = issue.path;
      const step =
        path[0] === "steps" && typeof path[1] === "number"
          ? `Step ${path[1] + 1}: `
          : "";
      const field = path.at(-1);
      if (field === "repositoryId") return "Choose a repository.";
      if (field === "environmentId") return `${step}Choose an environment.`;
      const labels: Record<string, string> = {
        name: "Name",
        description: "Description",
        command: "Command",
        timeoutSeconds: "Timeout",
        steps: "Steps",
      };
      return `${step}${labels[String(field)] ?? "Configuration"}: ${issue.message}`;
    })
    .join(" ");
}
