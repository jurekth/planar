import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@newfront/ui/components/skeleton";
const languages: Record<string, string> = {
  css: "css",
  html: "html",
  js: "javascript",
  jsx: "jsx",
  json: "json",
  py: "python",
  sh: "bash",
  ts: "typescript",
  tsx: "tsx",
  xml: "xml",
  yaml: "yaml",
  yml: "yaml",
};

export function SourcePreview({
  source,
  name,
}: {
  source: string;
  name: string;
}) {
  const extension = name.split(".").pop()?.toLowerCase() || "";
  const language = languages[extension] || "text";
  const highlighted = useQuery({
    queryKey: ["highlight", name, source],
    queryFn: async () => {
      const { codeToHtml } = await import("@/lib/highlight");
      return codeToHtml(source, {
        lang: language,
        themes: { light: "vitesse-light", dark: "vitesse-dark" },
        defaultColor: false,
      });
    },
    staleTime: Infinity,
    retry: false,
  });

  if (highlighted.isPending)
    return (
      <Skeleton
        className="h-40 w-full"
        role="status"
        aria-label="Highlighting source file"
      />
    );
  if (highlighted.isError)
    return (
      <pre className="overflow-x-auto whitespace-pre rounded-md bg-muted p-4 font-mono text-xs">
        {source}
      </pre>
    );
  return (
    <div
      className="repository-source"
      aria-label="Source preview"
      dangerouslySetInnerHTML={{ __html: highlighted.data }}
    />
  );
}
