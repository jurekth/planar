import { useRef, type ReactNode } from "react";
import { Dialog as Primitive } from "@base-ui/react/dialog";
import { X } from "lucide-react";

export function Dialog({
  title,
  children,
  onClose,
  className = "",
  footer,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  className?: string;
  footer?: ReactNode;
}) {
  const popup = useRef<HTMLDivElement>(null);
  // Imperative callers mount the dialog without a Base UI trigger.
  const returnFocus = useRef(document.activeElement as HTMLElement | null);
  return (
    <Primitive.Root
      defaultOpen
      onOpenChangeComplete={(open) => {
        if (!open) onClose();
      }}
    >
      <Primitive.Portal>
        <Primitive.Backdrop className="dialog-backdrop" />
        <Primitive.Popup
          ref={popup}
          className={`app-dialog ${className}`}
          initialFocus={() =>
            popup.current?.querySelector<HTMLElement>("[data-autofocus]") ??
            true
          }
          finalFocus={returnFocus}
        >
          <div className="dialog-heading">
            <Primitive.Title>{title}</Primitive.Title>
            <Primitive.Close className="icon-button" aria-label="Close dialog">
              <X />
            </Primitive.Close>
          </div>
          <div className="dialog-content">{children}</div>
          {footer && <footer className="dialog-footer">{footer}</footer>}
        </Primitive.Popup>
      </Primitive.Portal>
    </Primitive.Root>
  );
}
