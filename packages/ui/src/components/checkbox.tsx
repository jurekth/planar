import { Checkbox as Primitive } from "@base-ui/react/checkbox";
import { CheckIcon, MinusIcon } from "./icons";
import { stateClassName } from "../lib/utils";

export function Checkbox({ className, ...props }: Primitive.Root.Props) {
  return (
    <Primitive.Root
      {...props}
      data-slot="checkbox"
      className={stateClassName("ui-checkbox", className)}
    >
      <Primitive.Indicator>
        {props.indeterminate ? <MinusIcon /> : <CheckIcon />}
      </Primitive.Indicator>
    </Primitive.Root>
  );
}
