import { ScrollArea as Primitive } from "@base-ui/react/scroll-area";
import type { ReactNode, Ref } from "react";
import { stateClassName } from "../lib/utils";
export function ScrollArea({
  children,
  className,
  viewportRef,
  ...props
}: Primitive.Root.Props & {
  children: ReactNode;
  /** The element that scrolls. */
  viewportRef?: Ref<HTMLDivElement>;
}) {
  return (
    <Primitive.Root
      {...props}
      className={stateClassName("ui-scroll-area", className)}
    >
      <Primitive.Viewport ref={viewportRef} className="ui-scroll-viewport">
        <Primitive.Content>{children}</Primitive.Content>
      </Primitive.Viewport>
      <Primitive.Scrollbar className="ui-scrollbar">
        <Primitive.Thumb className="ui-scroll-thumb" />
      </Primitive.Scrollbar>
      <Primitive.Scrollbar orientation="horizontal" className="ui-scrollbar">
        <Primitive.Thumb className="ui-scroll-thumb" />
      </Primitive.Scrollbar>
      <Primitive.Corner />
    </Primitive.Root>
  );
}
