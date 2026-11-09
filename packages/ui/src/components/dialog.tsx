import { useRef, type ReactNode } from "react";
import { Dialog as Primitive } from "@base-ui/react/dialog";
import { X } from "lucide-react";

export function Dialog({
  title,
  children,
  onClose,
  className = "",
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  className?: string;
}) {
  const popup = useRef<HTMLDivElement>(null);
  // Imperative callers mount the dialog without a Base UI trigger.
  const returnFocus = useRef(document.activeElement as HTMLElement | null);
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
          ref={popup}
          className={`app-dialog ${className}`}
          initialFocus={() =>
            popup.current?.querySelector<HTMLElement>("[data-autofocus]") ??
            popup.current
          }
          finalFocus={returnFocus}
        >
          <div className="dialog-heading">
            <Primitive.Title>{title}</Primitive.Title>
            <Primitive.Close className="icon-button" aria-label="Close dialog">
              <X />
            </Primitive.Close>
          </div>
          {children}
        </Primitive.Popup>
      </Primitive.Portal>
    </Primitive.Root>
  );
}
