import { MarkdownListItem } from "@/components/markdown-list-item";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { contentsQuery, type RepositoryContent } from "@/api/repositories";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  decodeUtf8Content,
  maxPreviewSize,
  rawFileUrl,
} from "@/lib/repository-file";

function relativePath(href: string, documentPath: string) {
  if (
    /^[a-z][a-z\d+.-]*:/i.test(href) ||
    href.startsWith("/") ||
    href.startsWith("#")
  )
    return null;
  const directory = documentPath.split("/").slice(0, -1).join("/");
  try {
    const url = new URL(
      href,
      `https://repository.local/${directory ? `${directory}/` : ""}`,
    );
    return { path: decodeURIComponent(url.pathname.slice(1)), hash: url.hash };
  } catch {
    return null;
  }
}

export function RepositoryMarkdown({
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
  const markdown = decodeUtf8Content(file);
  if (markdown === null)
    return (
      <p className="text-sm text-muted-foreground">
        This Markdown file cannot be displayed as UTF-8 text. Use View raw to
        open it.
      </p>
    );

  return (
    <div className="repository-markdown break-words">
      <Markdown
        remarkPlugins={[remarkGfm]}
        components={{
          li: MarkdownListItem,
          a({ href, children, ...props }) {
            const relative =
              href && file.path ? relativePath(href, file.path) : null;
            return relative ? (
              <Link
                to="/$owner/$repo/tree/$"
                params={{ owner, repo, _splat: relative.path }}
                search={{ ref: selectedRef }}
                hash={relative.hash || undefined}
              >
                {children}
              </Link>
            ) : (
              <a href={href} {...props}>
                {children}
              </a>
            );
          },
          img({ src, alt, ...props }) {
            const relative =
              src && file.path ? relativePath(src, file.path) : null;
            const imageSrc = relative
              ? rawFileUrl(owner, repo, selectedRef, relative.path)
              : src;
            return (
              <img src={imageSrc} alt={alt || ""} loading="lazy" {...props} />
            );
          },
        }}
      >
        {markdown}
      </Markdown>
    </div>
  );
}

export function RepositoryReadme({
  owner,
  repo,
  selectedRef,
  path,
}: {
  owner: string;
  repo: string;
  selectedRef: string;
  path: string;
}) {
  const contents = useQuery(contentsQuery(owner, repo, selectedRef, path));
  return (
    <section
      className="mt-4 overflow-hidden rounded-lg border"
      aria-label={`${path} preview`}
    >
      <div className="border-b bg-muted/40 px-4 py-3 text-sm font-semibold">
        {path}
      </div>
      <div className="p-5">
        {contents.isPending ? (
          <Skeleton
            className="h-32 w-full"
            role="status"
            aria-label="Loading README"
          />
        ) : contents.isError ? (
          <div role="alert">
            <p className="mb-3">{contents.error.message}</p>
            <Button variant="outline" onClick={() => void contents.refetch()}>
              Try again
            </Button>
          </div>
        ) : Array.isArray(contents.data) ? (
          <p className="text-sm text-muted-foreground">
            README preview unavailable.
          </p>
        ) : (contents.data.size ?? 0) > maxPreviewSize ? (
          <p className="text-sm text-muted-foreground">
            README is too large to preview.{" "}
            <a
              className="text-primary hover:underline "
              href={rawFileUrl(owner, repo, selectedRef, path)}
            >
              View raw
            </a>
          </p>
        ) : (
          <RepositoryMarkdown
            file={contents.data}
            owner={owner}
            repo={repo}
            selectedRef={selectedRef}
          />
        )}
      </div>
    </section>
  );
}
