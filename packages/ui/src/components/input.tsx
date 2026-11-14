import { Input as Primitive } from "@base-ui/react/input";
import { stateClassName } from "../lib/utils";
export function Input({
  className,
  variant = "default",
  ...props
}: Primitive.Props & { variant?: "default" | "title" }) {
  return (
    <Primitive
      data-autofocus={props.autoFocus || undefined}
      {...props}
      data-slot="input"
      data-variant={variant}
      className={stateClassName("ui-input", className)}
    />
  );
}
