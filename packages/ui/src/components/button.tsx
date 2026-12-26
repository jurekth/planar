import { Button as Primitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { stateClassName } from "../lib/utils";

const buttonVariants = cva("ui-button", {
  variants: {
    variant: {
      default: "ui-button-primary",
      secondary: "ui-button-secondary",
      ghost: "ui-button-ghost",
      destructive: "ui-button-danger",
      link: "ui-button-link",
      plain: "",
    },
    size: {
      default: "ui-button-md",
      xs: "ui-button-xs",
      sm: "ui-button-sm",
      lg: "ui-button-lg",
      icon: "ui-button-icon",
      "icon-xs": "ui-button-icon-xs",
      "icon-sm": "ui-button-icon",
      "icon-lg": "ui-button-icon-lg",
    },
  },
  defaultVariants: { variant: "default", size: "default" },
});
export function Button({
  className,
  variant,
  size,
  ...props
}: Primitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <Primitive
      {...props}
      data-slot="button"
      className={stateClassName(buttonVariants({ variant, size }), className)}
    />
  );
}
export function IconButton({
  label,
  className,
  ...props
}: Omit<Primitive.Props, "aria-label"> &
  Pick<VariantProps<typeof buttonVariants>, "variant"> & { label: string }) {
  return (
    <Button
      variant="ghost"
      size="icon"
      {...props}
      aria-label={label}
      className={className}
    />
  );
}
export { buttonVariants };
