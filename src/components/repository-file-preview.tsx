import { useQuery } from "@tanstack/react-query";
import type { RepositoryContent } from "@/api/repositories";
import { Skeleton } from "@/components/ui/skeleton";
import { RepositoryMarkdown } from "@/components/repository-markdown";
import {
  decodeUtf8Content,
  maxPreviewSize,
  rawFileUrl,
} from "@/lib/repository-file";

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
  owner,
  repo,
  selectedRef,
}: {
  file: RepositoryContent;
  owner: string;
  repo: string;
  selectedRef: string;
}) {
  if (file.type !== "file" || !file.path) return null;
  if ((file.size ?? 0) > maxPreviewSize)
    return (
      <p className="text-sm text-muted-foreground">
        This file is too large to preview. Use View raw to open it.
      </p>
    );

  if (imageExtensions.test(file.path))
    return (
      <img
        src={rawFileUrl(owner, repo, selectedRef, file.path)}
        alt={file.name || "Repository image"}
        className="max-h-[32rem] max-w-full object-contain"
      />
    );

  if (/\.md$/i.test(file.path))
    return (
      <RepositoryMarkdown
        file={file}
        owner={owner}
        repo={repo}
        selectedRef={selectedRef}
      />
    );

  const source = decodeUtf8Content(file);
  if (source === null || /[\u0000-\u0008\u000E-\u001F]/.test(source))
    return (
      <p className="text-sm text-muted-foreground">
        This file cannot be previewed as text. Use View raw to open it.
      </p>
    );

  return <SourcePreview source={source} name={file.name || file.path} />;
}
