import { useRef, useState, type KeyboardEvent } from "react";
import { activityIcons, type ActivityIconName } from "@newfront/domain";
import { ChevronDownIcon } from "@newfront/ui/components/icons";
import { Popover } from "@newfront/ui/components/primitives";
import { glyphs } from "@newfront/data/activity-icon";

const columns = 9;
const moves: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -columns,
  ArrowDown: columns,
};
/** Shows the activity's icon and opens the others to choose from. */
export function IconPicker({
  value,
  onChange,
  disabled,
}: {
  value: ActivityIconName;
  onChange: (icon: ActivityIconName) => void;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const grid = useRef<HTMLDivElement>(null);
  const Current = glyphs[value];
  // The chosen icon is the one tab stop; arrow keys reach the rest.
  function onKeyDown(event: KeyboardEvent) {
    const by = moves[event.key];
    if (!by) return;
    event.preventDefault();
    const buttons = [...grid.current!.querySelectorAll("button")];
    const at = buttons.findIndex((b) => b === document.activeElement);
    buttons[at + by]?.focus();
  }
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        className="icon-trigger"
        aria-label={`Icon: ${value}`}
        title="Change icon"
        disabled={disabled}
      >
        <Current size={22} />
        <ChevronDownIcon size={12} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner align="start" sideOffset={6} collisionPadding={12}>
          <Popover.Popup
            aria-label="Icon"
            initialFocus={() =>
              grid.current?.querySelector<HTMLElement>("[tabindex='0']") ?? true
            }
          >
            <div
              ref={grid}
              className="icon-grid"
              style={{
                gridTemplateColumns: `repeat(${columns}, minmax(0, 34px))`,
              }}
              onKeyDown={onKeyDown}
            >
              {activityIcons.map((name) => {
                const Icon = glyphs[name];
                return (
                  <button
                    key={name}
                    type="button"
                    tabIndex={name === value ? 0 : -1}
                    aria-label={name}
                    aria-pressed={name === value}
                    title={name[0]!.toUpperCase() + name.slice(1)}
                    onClick={() => {
                      onChange(name);
                      setOpen(false);
                    }}
                  >
                    <Icon size={18} />
                  </button>
                );
              })}
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
