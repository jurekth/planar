import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { contentsQuery, type RepositoryContent } from "@/api/repositories";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

function decodeContent(file: RepositoryContent) {
  if (file.encoding !== "base64" || !file.content) return null;
  try {
    const bytes = Uint8Array.from(atob(file.content.replace(/\s/g, "")), character => character.charCodeAt(0));
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

function relativePath(href: string, documentPath: string) {
  if (/^[a-z][a-z\d+.-]*:/i.test(href) || href.startsWith("/") || href.startsWith("#")) return null;
  const directory = documentPath.split("/").slice(0, -1).join("/");
  try {
    const url = new URL(href, `https://repository.local/${directory ? `${directory}/` : ""}`);
    return { path: decodeURIComponent(url.pathname.slice(1)), hash: url.hash };
  } catch {
    return null;
  }
}

export function RepositoryMarkdown({ file, owner, repo, selectedRef }: {
  file: RepositoryContent; owner: string; repo: string; selectedRef: string;
}) {
  const markdown = decodeContent(file);
  if (markdown === null) return <p className="text-sm text-muted-foreground">This Markdown file cannot be displayed as UTF-8 text. Use View raw to open it.</p>;

  return (
    <div className="repository-markdown break-words">
      <Markdown remarkPlugins={[remarkGfm]} components={{
        a({ href, children, ...props }) {
          const relative = href && file.path ? relativePath(href, file.path) : null;
          return relative ? (
            <Link to="/$owner/$repo/tree/$" params={{ owner, repo, _splat: relative.path }} search={{ ref: selectedRef }} hash={relative.hash || undefined}>{children}</Link>
          ) : <a href={href} {...props}>{children}</a>;
        },
        img({ src, alt, ...props }) {
          const relative = src && file.path ? relativePath(src, file.path) : null;
          const imageSrc = relative
            ? `/api/v1/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/raw/${relative.path.split("/").map(encodeURIComponent).join("/")}?ref=${encodeURIComponent(selectedRef)}`
            : src;
          return <img src={imageSrc} alt={alt || ""} loading="lazy" {...props} />;
        },
      }}>{markdown}</Markdown>
    </div>
  );
}

export function RepositoryReadme({ owner, repo, selectedRef, path }: {
  owner: string; repo: string; selectedRef: string; path: string;
}) {
  const contents = useQuery(contentsQuery(owner, repo, selectedRef, path));
  return (
    <section className="mt-4 overflow-hidden rounded-lg border" aria-label={`${path} preview`}>
      <div className="border-b bg-muted/40 px-4 py-3 text-sm font-semibold">{path}</div>
      <div className="p-5">
        {contents.isPending ? <Skeleton className="h-32 w-full" role="status" aria-label="Loading README" />
          : contents.isError ? <div role="alert"><p className="mb-3">{contents.error.message}</p><Button variant="outline" onClick={() => void contents.refetch()}>Try again</Button></div>
          : Array.isArray(contents.data) ? <p className="text-sm text-muted-foreground">README preview unavailable.</p>
          : <RepositoryMarkdown file={contents.data} owner={owner} repo={repo} selectedRef={selectedRef} />}
      </div>
    </section>
  );
}
