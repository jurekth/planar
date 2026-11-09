import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { MarkdownListItem } from "@/components/markdown-list-item";
import type { RepositoryLinks } from "./types";

export function relativePath(href: string, documentPath: string) {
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
  source,
  path,
  links,
}: {
  source: string;
  path: string;
  links: RepositoryLinks;
}) {
  return (
    <div className="repository-markdown break-words">
      <Markdown
        remarkPlugins={[remarkGfm]}
        components={{
          li: MarkdownListItem,
          a({ href, children, ...props }) {
            const relative = href ? relativePath(href, path) : null;
            return (
              <a
                href={
                  relative ? links.file(relative.path) + relative.hash : href
                }
                {...props}
              >
                {children}
              </a>
            );
          },
          img({ src, alt, ...props }) {
            const relative = src ? relativePath(src, path) : null;
            return (
              <img
                src={relative ? links.raw(relative.path) : src}
                alt={alt ?? ""}
                loading="lazy"
                {...props}
              />
            );
          },
        }}
      >
        {source}
      </Markdown>
    </div>
  );
}
