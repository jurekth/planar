import type { ComponentProps } from "react";
import { Avatar as Primitive } from "@base-ui/react/avatar";
import { cn } from "../lib/utils";
function Avatar({
  className,
  size = "default",
  ...props
}: Primitive.Root.Props & { size?: "default" | "sm" | "lg" }) {
  return (
    <Primitive.Root
      {...props}
      data-slot="avatar"
      data-size={size}
      className={
        typeof className === "function" ? className : cn("ui-avatar", className)
      }
    />
  );
}
function AvatarImage({ className, ...props }: Primitive.Image.Props) {
  return (
    <Primitive.Image
      {...props}
      className={
        typeof className === "function"
          ? className
          : cn("ui-avatar-image", className)
      }
    />
  );
}
function AvatarFallback({ className, ...props }: Primitive.Fallback.Props) {
  return (
    <Primitive.Fallback
      {...props}
      className={
        typeof className === "function"
          ? className
          : cn("ui-avatar-fallback", className)
      }
    />
  );
}
function AvatarBadge({ className, ...props }: ComponentProps<"span">) {
  return <span {...props} className={cn("ui-avatar-presence", className)} />;
}
function AvatarGroup({ className, ...props }: ComponentProps<"div">) {
  return <div {...props} className={cn("ui-avatar-group", className)} />;
}
function AvatarGroupCount({ className, ...props }: ComponentProps<"div">) {
  return <div {...props} className={cn("ui-avatar-count", className)} />;
}
export {
  Avatar,
  AvatarImage,
  AvatarFallback,
  AvatarBadge,
  AvatarGroup,
  AvatarGroupCount,
};
