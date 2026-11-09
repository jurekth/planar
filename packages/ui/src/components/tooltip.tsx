import { useId, type ReactElement } from "react";
import { Tooltip as Primitive } from "@base-ui/react/tooltip";
export function Tooltip({
  label,
  children,
}: {
  label: string;
  children: ReactElement;
}) {
  const id = useId();
  return (
    <Primitive.Provider delay={250}>
      <Primitive.Root>
        <Primitive.Trigger render={children} aria-describedby={id} />
        <Primitive.Portal>
          <Primitive.Positioner sideOffset={8} className="menu-positioner">
            <Primitive.Popup role="tooltip" id={id} className="tooltip-popup">
              {label}
            </Primitive.Popup>
          </Primitive.Positioner>
        </Primitive.Portal>
      </Primitive.Root>
    </Primitive.Provider>
  );
}
