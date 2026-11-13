import { RadioGroup as Group } from "@base-ui/react/radio-group";
import { Radio as Primitive } from "@base-ui/react/radio";
import type { ReactNode } from "react";
export function RadioGroup(props: Group.Props<string>) {
  return <Group {...props} />;
}
export function Radio({
  value,
  children,
  disabled,
  ...props
}: Omit<Primitive.Root.Props, "children"> & { children: ReactNode }) {
  return (
    <label className="ui-radio-option">
      <Primitive.Root
        {...props}
        value={value}
        disabled={disabled}
        className="ui-radio"
      >
        <Primitive.Indicator className="ui-radio-dot" />
      </Primitive.Root>
      <span>{children}</span>
    </label>
  );
}
