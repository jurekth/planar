import type { ReactNode } from "react";
import { Slider as Primitive } from "@base-ui/react/slider";

/** Drag anywhere along the track. The fill takes `--fill`. */
export function Slider({
  value,
  onValueChange,
  min = 0,
  max,
  step,
  size = "sm",
  disabled,
  text,
  children,
  "aria-label": ariaLabel,
}: {
  value: number;
  onValueChange: (value: number) => void;
  min?: number;
  max: number;
  step: number;
  size?: "sm" | "lg";
  disabled?: boolean;
  /** Reads the value aloud with its unit. */
  text: (value: number) => string;
  /** Marks drawn on the track. */
  children?: ReactNode;
  "aria-label": string;
}) {
  return (
    <Primitive.Root
      className="ui-slider"
      data-size={size}
      value={value}
      onValueChange={(next) => onValueChange(next)}
      min={min}
      max={max}
      step={step}
      largeStep={step * 5}
      disabled={disabled}
      thumbAlignment="edge"
    >
      <Primitive.Control className="ui-slider-control">
        <Primitive.Track className="ui-slider-track">
          <Primitive.Indicator className="ui-slider-fill" />
          {children}
          <Primitive.Thumb
            className="ui-slider-thumb"
            aria-label={ariaLabel}
            getAriaValueText={(_, current) => text(current)}
          />
        </Primitive.Track>
      </Primitive.Control>
    </Primitive.Root>
  );
}
