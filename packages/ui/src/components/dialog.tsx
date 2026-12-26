import {
  useRef,
  type ComponentProps,
  type ReactNode,
  type RefObject,
} from "react";
import { Dialog as Primitive } from "@base-ui/react/dialog";
import { CloseIcon, ChevronRightIcon } from "./icons";
import { Switch } from "./primitives";
import { cn } from "../lib/utils";

/**
 * Modal with one keyboard, focus and dismissal contract.
 *
 * - `variant="default"`: titled panel for settings, details and small prompts.
 * - `variant="compose"`: Linear's create modal. Header holds an optional `context`
 *   chip plus the title as a breadcrumb; compose the body from `DialogForm`,
 *   `DialogBody`, `DialogProperties` and `DialogFooter`.
 * - `size` only applies to the default variant ("sm" confirmations, "lg" wide).
 */
export function Dialog({
  title,
  pending = false,
  children,
  onClose,
  className = "",
  footer,
  variant = "default",
  size,
  context,
}: {
  title: string;
  pending?: boolean;
  children: ReactNode;
  onClose: () => void;
  className?: string;
  footer?: ReactNode;
  variant?: "default" | "compose";
  size?: "sm" | "lg";
  context?: ReactNode;
}) {
  const popup = useRef<HTMLDivElement>(null);
  // Imperative callers mount the dialog without a Base UI trigger.
  const returnFocus = useRef(document.activeElement as HTMLElement | null);
  return (
    <Primitive.Root
      defaultOpen
      onOpenChange={(open, details) => {
        if (!open && pending) details.cancel();
      }}
      onOpenChangeComplete={(open) => {
        if (!open) onClose();
      }}
    >
      <Primitive.Portal>
        <Primitive.Backdrop forceRender className="dialog-backdrop" />
        <Primitive.Popup
          ref={popup}
          className={cn("app-dialog", className)}
          data-variant={variant}
          data-size={size}
          initialFocus={() =>
            popup.current?.querySelector<HTMLElement>("[data-autofocus]") ??
            true
          }
          finalFocus={() =>
            // What opened it can be gone, for instance once it was deleted, and
            // Safari doesn't focus the button that was clicked.
            returnFocus.current?.isConnected &&
            returnFocus.current !== document.body
              ? returnFocus.current
              : document.querySelector("main")
          }
        >
          <div className="dialog-heading">
            {variant === "compose" ? (
              <div className="dialog-breadcrumb">
                {context && (
                  <>
                    <span className="dialog-context">{context}</span>
                    <ChevronRightIcon size={12} aria-hidden="true" />
                  </>
                )}
                <Primitive.Title>{title}</Primitive.Title>
              </div>
            ) : (
              <Primitive.Title>{title}</Primitive.Title>
            )}
            <Primitive.Close
              disabled={pending}
              className="icon-button"
              aria-label="Close dialog"
            >
              <CloseIcon />
            </Primitive.Close>
          </div>
          <div className="dialog-content">{children}</div>
          {footer && <footer className="dialog-footer">{footer}</footer>}
        </Primitive.Popup>
      </Primitive.Portal>
    </Primitive.Root>
  );
}

/**
 * A panel that takes over the page, leaving a margin of it in view, or none with
 * `fill`. It lays out its own content and way out.
 */
export function ExpandedDialog({
  title,
  fill,
  className,
  returnFocus,
  onClose,
  children,
}: {
  /** Read aloud rather than shown. */
  title: string;
  fill: boolean;
  className: string;
  returnFocus: RefObject<HTMLElement | null>;
  onClose: () => void;
  children: ReactNode;
}) {
  const popup = useRef<HTMLDivElement>(null);
  return (
    <Primitive.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Primitive.Portal>
        <Primitive.Backdrop className="dialog-backdrop" />
        <Primitive.Popup
          className={cn("expanded-dialog", className)}
          data-fill={fill}
          ref={popup}
          aria-label={title}
          initialFocus={() =>
            popup.current?.querySelector<HTMLElement>("[data-autofocus]") ??
            true
          }
          finalFocus={returnFocus}
        >
          {children}
        </Primitive.Popup>
      </Primitive.Portal>
    </Primitive.Root>
  );
}

/** Wrap a compose dialog's pieces so the footer sits inside the submitted form. */
export function DialogForm({ className, ...props }: ComponentProps<"form">) {
  return <form {...props} className={cn("dialog-form", className)} />;
}

/** Title input and description textarea: `Input variant="title"`, `Textarea variant="plain"`. */
export function DialogBody({ children }: { children: ReactNode }) {
  return <div className="dialog-body">{children}</div>;
}

/** Row of property chips (`Select variant="pill"`). */
export function DialogProperties({ children }: { children: ReactNode }) {
  return <div className="dialog-properties">{children}</div>;
}

/** Right-aligned actions (Cancel, Create) with an optional left-aligned `start` slot. */
export function DialogFooter({
  start,
  children,
}: {
  start?: ReactNode;
  children: ReactNode;
}) {
  return (
    <footer className="dialog-footer">
      {start && <div className="dialog-footer-start">{start}</div>}
      {children}
    </footer>
  );
}

/** Labelled switch for the footer's `start` slot, e.g. "Create more". */
export function DialogToggle({
  label,
  checked,
  onCheckedChange,
}: {
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <label className="dialog-toggle">
      <Switch.Root checked={checked} onCheckedChange={onCheckedChange}>
        <Switch.Thumb />
      </Switch.Root>
      {label}
    </label>
  );
}
