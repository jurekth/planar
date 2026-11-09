import * as React from "react";
import { Input as InputPrimitive } from "@base-ui/react/input";
import { cn } from "../lib/utils";

function Input({
  className,
  type,
  variant = "default",
  ...props
}: React.ComponentProps<"input"> & { variant?: "default" | "title" }) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      data-variant={variant}
      className={cn(
        "w-full min-w-0 transition-colors outline-none placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring",
        variant === "title"
          ? "h-10 rounded-none border-0 bg-transparent px-0 text-lg font-semibold focus-visible:outline-1 focus-visible:outline-ring focus-visible:ring-0"
          : "min-h-8 rounded-lg border border-input bg-background px-3 py-1.5 text-[16px] leading-4 md:text-sm",
        className,
      )}
      {...props}
    />
  );
}
export { Input };
