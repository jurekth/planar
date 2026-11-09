import { useQuery } from "@tanstack/react-query";
import type { RepositoryFile, RepositoryLinks } from "./types";
import { Skeleton } from "@newfront/ui/components/skeleton";
import { RepositoryMarkdown } from "./repository-markdown";
const maxPreviewSize = 512 * 1024;

const imageExtensions = /\.(?:avif|bmp|gif|ico|jpe?g|png|svg|webp)$/i;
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

function SourcePreview({ source, name }: { source: string; name: string }) {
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
    <section
      className="overflow-hidden rounded-lg border "
      aria-label="Source preview"
    >
      <div className="flex items-center justify-between border-b bg-muted/40 px-4 py-2 text-xs font-medium text-muted-foreground">
        <span>Source preview</span>
        <span>{language}</span>
      </div>
      <div
        className="repository-source"
        dangerouslySetInnerHTML={{ __html: highlighted.data }}
      />
    </section>
  );
}

export function RepositoryFilePreview({
  file,
  links,
}: {
  file: RepositoryFile;
  links: RepositoryLinks;
}) {
  if (file.size > maxPreviewSize)
    return (
      <p className="text-sm text-muted-foreground">
        This file is too large to preview. Use View raw to open it.
      </p>
    );

  if (imageExtensions.test(file.path))
    return (
      <img
        src={links.raw(file.path)}
        alt={file.name}
        className="max-h-[32rem] max-w-full object-contain"
      />
    );

  if (/\.md$/i.test(file.path) && file.text !== null)
    return (
      <RepositoryMarkdown source={file.text} path={file.path} links={links} />
    );

  const source = file.text;
  if (source === null || /[\u0000-\u0008\u000E-\u001F]/.test(source))
    return (
      <p className="text-sm text-muted-foreground">
        This file cannot be previewed as text. Use View raw to open it.
      </p>
    );

  return <SourcePreview source={source} name={file.name} />;
}
