import { Field } from "@base-ui/react/field";
import type { ChangeEvent, ComponentProps, FocusEvent } from "react";
import { cn } from "../lib/utils";
/** Keep control state on Field.Control; render carries textarea-only attributes. */
export function Textarea({
  className,
  value,
  defaultValue,
  onChange,
  onBlur,
  onFocus,
  name,
  id,
  disabled,
  required,
  readOnly,
  variant = "default",
  ...props
}: ComponentProps<"textarea"> & { variant?: "default" | "plain" }) {
  return (
    <Field.Control
      render={<textarea {...props} />}
      value={value}
      defaultValue={defaultValue}
      name={name}
      id={id}
      disabled={disabled}
      required={required}
      readOnly={readOnly}
      onChange={(event) =>
        onChange?.(event as unknown as ChangeEvent<HTMLTextAreaElement>)
      }
      onBlur={(event) =>
        onBlur?.(event as unknown as FocusEvent<HTMLTextAreaElement>)
      }
      onFocus={(event) =>
        onFocus?.(event as unknown as FocusEvent<HTMLTextAreaElement>)
      }
      data-autofocus={props.autoFocus || undefined}
      data-slot="textarea"
      data-variant={variant}
      className={cn("ui-textarea", className)}
    />
  );
}
