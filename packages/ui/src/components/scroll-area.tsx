import { ScrollArea as Primitive } from "@base-ui/react/scroll-area";
import type { ReactNode } from "react";
import { cn } from "../lib/utils";
export function ScrollArea({
  children,
  className,
  ...props
}: Primitive.Root.Props & { children: ReactNode }) {
  return (
    <Primitive.Root
      {...props}
      className={
        typeof className === "function"
          ? className
          : cn("ui-scroll-area", className)
      }
    >
      <Primitive.Viewport className="ui-scroll-viewport">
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
