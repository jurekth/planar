import type { ReactElement, ReactNode } from "react";
import { Tooltip as Primitive } from "@base-ui/react/tooltip";

function Surface({
  anchor,
  children,
}: {
  anchor?: Element | null;
  children: ReactNode;
}) {
  return (
    <Primitive.Portal>
      <Primitive.Positioner
        anchor={anchor}
        sideOffset={8}
        className="menu-positioner"
      >
        <Primitive.Popup className="tooltip-popup">{children}</Primitive.Popup>
      </Primitive.Positioner>
    </Primitive.Portal>
  );
}
export function Tooltip({
  label,
  children,
}: {
  label: string;
  children: ReactElement;
}) {
  return (
    <Primitive.Provider delay={250}>
      <Primitive.Root>
        <Primitive.Trigger render={children} />
        <Surface>{label}</Surface>
      </Primitive.Root>
    </Primitive.Provider>
  );
}
/** One tooltip for a dense grid: the caller tracks which element is hovered. */
export function AnchoredTooltip({
  anchor,
  label,
  onClose,
}: {
  anchor: Element | null;
  label: string;
  onClose: () => void;
}) {
  return (
    <Primitive.Root
      open={!!anchor}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Surface anchor={anchor}>{label}</Surface>
    </Primitive.Root>
  );
}
