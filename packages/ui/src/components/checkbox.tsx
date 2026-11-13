import { Checkbox as Primitive } from "@base-ui/react/checkbox";
import { Check, Minus } from "lucide-react";
import { stateClassName } from "../lib/utils";

export function Checkbox({ className, ...props }: Primitive.Root.Props) {
  return (
    <Primitive.Root
      {...props}
      data-slot="checkbox"
      className={stateClassName("ui-checkbox", className)}
    >
      <Primitive.Indicator>
        {props.indeterminate ? <Minus /> : <Check />}
      </Primitive.Indicator>
    </Primitive.Root>
  );
}
