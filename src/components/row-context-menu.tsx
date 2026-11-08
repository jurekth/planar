import type { ReactNode } from "react";
import { ContextMenu } from "@base-ui/react/context-menu";
import { Copy, ExternalLink } from "lucide-react";
import { toast } from "./toast";
export function RowContextMenu({
  url,
  children,
}: {
  url: string;
  children: ReactNode;
}) {
  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger>{children}</ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner className="menu-positioner">
          <ContextMenu.Popup className="context-menu">
            <ContextMenu.LinkItem
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="menu-item"
            >
              <ExternalLink />
              Open in new tab
            </ContextMenu.LinkItem>
            <ContextMenu.Item
              className="menu-item"
              onClick={() => {
                void navigator.clipboard
                  .writeText(new URL(url, location.origin).href)
                  .then(() => toast("Link copied"))
                  .catch(() => toast("Could not copy link"));
              }}
            >
              <Copy />
              Copy link
            </ContextMenu.Item>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  );
}
