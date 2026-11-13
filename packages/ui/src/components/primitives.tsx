import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { ContextMenu as ContextMenuPrimitive } from "@base-ui/react/context-menu";
import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { Switch as SwitchPrimitive } from "@base-ui/react/switch";
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import { ToggleGroup as ToggleGroupPrimitive } from "@base-ui/react/toggle-group";
import { Collapsible as CollapsiblePrimitive } from "@base-ui/react/collapsible";
import { Separator as SeparatorPrimitive } from "@base-ui/react/separator";
import { Form as FormPrimitive } from "@base-ui/react/form";
import { Field as FieldPrimitive } from "@base-ui/react/field";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "../lib/utils";
import { ChevronRight } from "lucide-react";

// React 19 forwards ref as a prop. Preserve primitive contracts, including render
// composition and state-function class names, at the styled package boundary.
function classes<S>(
  base: string,
  value?: string | ((state: S) => string | undefined),
) {
  return typeof value === "function"
    ? (state: S) => cn(base, value(state))
    : cn(base, value);
}
export const Menu = {
  ...MenuPrimitive,
  Positioner: ({ className, ...p }: MenuPrimitive.Positioner.Props) => (
    <MenuPrimitive.Positioner
      {...p}
      className={classes("ui-positioner", className)}
    />
  ),
  Popup: ({ className, ...p }: MenuPrimitive.Popup.Props) => (
    <MenuPrimitive.Popup
      {...p}
      className={classes("ui-popup context-menu", className)}
    />
  ),
  Item: ({ className, ...p }: MenuPrimitive.Item.Props) => (
    <MenuPrimitive.Item {...p} className={classes("menu-item", className)} />
  ),
  LinkItem: ({ className, ...p }: MenuPrimitive.LinkItem.Props) => (
    <MenuPrimitive.LinkItem
      {...p}
      className={classes("menu-item", className)}
    />
  ),
  Separator: ({ className, ...p }: MenuPrimitive.Separator.Props) => (
    <MenuPrimitive.Separator
      {...p}
      className={classes("ui-separator", className)}
    />
  ),
};
export const ContextMenu = {
  ...ContextMenuPrimitive,
  Positioner: ({ className, ...p }: ContextMenuPrimitive.Positioner.Props) => (
    <ContextMenuPrimitive.Positioner
      {...p}
      className={classes("ui-positioner", className)}
    />
  ),
  Popup: ({ className, ...p }: ContextMenuPrimitive.Popup.Props) => (
    <ContextMenuPrimitive.Popup
      {...p}
      className={classes("ui-popup context-menu", className)}
    />
  ),
  Item: ({ className, ...p }: ContextMenuPrimitive.Item.Props) => (
    <ContextMenuPrimitive.Item
      {...p}
      className={classes("menu-item", className)}
    />
  ),
};
export const Popover = {
  ...PopoverPrimitive,
  Positioner: ({ className, ...p }: PopoverPrimitive.Positioner.Props) => (
    <PopoverPrimitive.Positioner
      {...p}
      className={classes("ui-positioner", className)}
    />
  ),
  Popup: ({ className, ...p }: PopoverPrimitive.Popup.Props) => (
    <PopoverPrimitive.Popup {...p} className={classes("ui-popup", className)} />
  ),
};
export const Switch = {
  Root: ({ className, ...p }: SwitchPrimitive.Root.Props) => (
    <SwitchPrimitive.Root {...p} className={classes("ui-switch", className)} />
  ),
  Thumb: ({ className, ...p }: SwitchPrimitive.Thumb.Props) => (
    <SwitchPrimitive.Thumb
      {...p}
      className={classes("ui-switch-thumb", className)}
    />
  ),
};
export const Tabs = {
  ...TabsPrimitive,
  List: ({ className, ...p }: TabsPrimitive.List.Props) => (
    <TabsPrimitive.List {...p} className={classes("ui-tabs-list", className)} />
  ),
  Tab: ({ className, ...p }: TabsPrimitive.Tab.Props) => (
    <TabsPrimitive.Tab {...p} className={classes("ui-tab", className)} />
  ),
  Panel: ({ className, ...p }: TabsPrimitive.Panel.Props) => (
    <TabsPrimitive.Panel
      {...p}
      className={classes("ui-tab-panel", className)}
    />
  ),
};
export function Toggle({ className, ...p }: TogglePrimitive.Props) {
  return <TogglePrimitive {...p} className={classes("ui-toggle", className)} />;
}
export function ToggleGroup({
  className,
  ...p
}: ComponentProps<typeof ToggleGroupPrimitive>) {
  return (
    <ToggleGroupPrimitive
      {...p}
      className={classes("ui-toggle-group", className)}
    />
  );
}
export const Collapsible = CollapsiblePrimitive;
export function Disclosure({
  title,
  children,
  className,
  defaultOpen,
}: {
  title: ReactNode;
  children: ReactNode;
  className?: string;
  defaultOpen?: boolean;
}) {
  return (
    <CollapsiblePrimitive.Root
      defaultOpen={defaultOpen}
      className={cn("ui-disclosure", className)}
    >
      <CollapsiblePrimitive.Trigger className="ui-disclosure-trigger">
        <ChevronRight size={14} />
        {title}
      </CollapsiblePrimitive.Trigger>
      <CollapsiblePrimitive.Panel className="ui-disclosure-panel">
        <div>{children}</div>
      </CollapsiblePrimitive.Panel>
    </CollapsiblePrimitive.Root>
  );
}
export function Separator({ className, ...p }: SeparatorPrimitive.Props) {
  return (
    <SeparatorPrimitive {...p} className={classes("ui-separator", className)} />
  );
}
export const Form = FormPrimitive;
export const Field = {
  ...FieldPrimitive,
  Root: ({ className, ...p }: FieldPrimitive.Root.Props) => (
    <FieldPrimitive.Root {...p} className={classes("ui-field", className)} />
  ),
  Label: ({ className, ...p }: FieldPrimitive.Label.Props) => (
    <FieldPrimitive.Label
      {...p}
      className={classes("ui-field-label", className)}
    />
  ),
  Error: ({ className, ...p }: FieldPrimitive.Error.Props) => (
    <FieldPrimitive.Error {...p} className={classes("form-error", className)} />
  ),
  Description: ({ className, ...p }: FieldPrimitive.Description.Props) => (
    <FieldPrimitive.Description
      {...p}
      className={classes("ui-field-description", className)}
    />
  ),
};
