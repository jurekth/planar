import { Popover } from "@newfront/ui/components/primitives";
import { useState } from "react";
import { Check, ChevronDown, Copy } from "lucide-react";
import { Button } from "@newfront/ui/components/button";
import { Input } from "@newfront/ui/components/input";

export function CloneMenu({ url }: { url: string }) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">(
    "idle",
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopyState("copied");
    } catch {
      setCopyState("error");
    }
  }

  return (
    <Popover.Root>
      <Popover.Trigger render={<Button />}>
        Code <ChevronDown aria-hidden="true" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={8} className="menu-positioner">
          <Popover.Popup
            aria-label="Clone repository"
            className="w-80 max-w-[calc(100vw-2rem)] rounded-lg border bg-popover p-4 text-popover-foreground shadow-(--shadow-menu)"
          >
            <h2 className="mb-3 text-sm font-semibold">
              Clone this repository
            </h2>
            <div className="flex gap-2">
              <Input
                readOnly
                value={url}
                aria-label="Clone URL"
                className="font-mono text-xs"
                onFocus={(event) => event.currentTarget.select()}
              />
              <Button
                variant="outline"
                size="icon"
                aria-label="Copy clone URL"
                onClick={() => void copy()}
              >
                {copyState === "copied" ? (
                  <Check aria-hidden="true" />
                ) : (
                  <Copy aria-hidden="true" />
                )}
              </Button>
            </div>
            <p role="status" className="mt-2 text-xs text-muted-foreground">
              {copyState === "copied"
                ? "Copied to clipboard."
                : copyState === "error"
                  ? "Select the URL above to copy it."
                  : "Use this URL with Git to clone the repository."}
            </p>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
