import { itemColors, type ItemColor } from "@newfront/domain";
import "./color-picker.css";

/** The colors for an event or a habit, one of which is chosen. */
export function ColorPicker({
  value,
  onChange,
  disabled,
}: {
  value: ItemColor;
  onChange: (color: ItemColor) => void;
  disabled?: boolean;
}) {
  return (
    <div className="color-picker" role="group" aria-label="Color">
      {itemColors.map((color) => (
        <button
          key={color}
          type="button"
          data-color={color}
          aria-label={color[0]!.toUpperCase() + color.slice(1)}
          aria-pressed={color === value}
          disabled={disabled}
          onClick={() => onChange(color)}
        />
      ))}
    </div>
  );
}
