import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  EllipsisIcon,
  InboxIcon,
  PlusIcon,
  SearchIcon,
} from "@newfront/ui/components/icons";
import { Button, IconButton } from "@newfront/ui/components/button";
import { Input } from "@newfront/ui/components/input";
import { Textarea } from "@newfront/ui/components/textarea";
import { Checkbox } from "@newfront/ui/components/checkbox";
import { Select } from "@newfront/ui/components/select";
import { MultiSelect } from "@newfront/ui/components/multi-select";
import { RadioGroup, Radio } from "@newfront/ui/components/radio-group";
import {
  Menu,
  Popover,
  ContextMenu,
  Switch,
  Tabs,
  Toggle,
  ToggleGroup,
  Field,
  Form,
  Separator,
  Disclosure,
} from "@newfront/ui/components/primitives";
import { Tooltip } from "@newfront/ui/components/tooltip";
import {
  Dialog,
  DialogBody,
  DialogFooter,
  DialogForm,
  DialogProperties,
  DialogToggle,
} from "@newfront/ui/components/dialog";
import { PropertyChip } from "@newfront/ui/components/property-chip";
import { ConfirmDialog } from "@newfront/ui/components/alert-dialog";
import { ScrollArea } from "@newfront/ui/components/scroll-area";
import { Badge } from "@newfront/ui/components/badge";
import { Avatar, AvatarFallback } from "@newfront/ui/components/avatar";
import { Skeleton } from "@newfront/ui/components/skeleton";
import { EmptyState } from "@newfront/ui/components/presentation";
import { CommandList } from "@newfront/ui/components/command";
import { toast } from "@/components/toast";
import { ViewHeader } from "@/components/view-layout";
export const Route = createFileRoute("/_authenticated/design-system")({
  component: Foundation,
});
const options = [
  { value: "open", label: "Open" },
  { value: "active", label: "Active" },
  { value: "done", label: "Done" },
];
function Foundation() {
  const [dialog, setDialog] = useState(false),
    [alert, setAlert] = useState(false),
    [value, setValue] = useState("open"),
    [values, setValues] = useState<string[]>([]);
  return (
    <section>
      <ViewHeader title="Design system" />
      <div className="foundation-preview">
        <section>
          <h1>Workspace typography</h1>
          <p className="foundation-body">
            Issue titles, document content and activity.
          </p>
          <p>Small · 13px · Inter Variable · 450</p>
          <small>Caption · 12px · Secondary text</small>
          <div className="foundation-swatches">
            {[
              "background",
              "sidebar",
              "card",
              "popover",
              "muted",
              "accent",
              "primary",
              "border",
              "foreground",
              "muted-foreground",
            ].map((v) => (
              <div key={v}>
                <i style={{ background: `var(--${v})` }} />
                <span>{v}</span>
              </div>
            ))}
          </div>
        </section>
        <section>
          <h2>Actions</h2>
          <div className="foundation-row">
            <Button>
              <PlusIcon />
              Create issue
            </Button>
            <Button variant="secondary">Edit</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">More</Button>
            <Button variant="destructive">Delete</Button>
            <Button disabled>Unavailable</Button>
            <Button disabled aria-busy>
              Saving…
            </Button>
            <Tooltip label="Search workspace">
              <IconButton label="Search">
                <SearchIcon />
              </IconButton>
            </Tooltip>
            <kbd>Ctrl K</kbd>
          </div>
        </section>
        <section>
          <h2>Fields and choices</h2>
          <Form
            className="foundation-grid"
            onSubmit={(e) => e.preventDefault()}
          >
            <Field.Root name="name">
              <Field.Label>Name</Field.Label>
              <Input required placeholder="Issue title" />
              <Field.Error match="valueMissing">Enter a name</Field.Error>
            </Field.Root>
            <Field.Root>
              <Field.Label>Description</Field.Label>
              <Textarea placeholder="Add a description…" />
            </Field.Root>
            <Input disabled value="Read only" aria-label="Disabled field" />
            <Select
              aria-label="Status"
              value={value}
              onValueChange={setValue}
              options={options}
            />
            <MultiSelect
              aria-label="Choices"
              options={options}
              value={values}
              onValueChange={setValues}
            />
            <label className="checkbox-row">
              <Checkbox defaultChecked />
              Show tags
            </label>
            <label className="checkbox-row">
              <Switch.Root aria-label="Notifications" defaultChecked>
                <Switch.Thumb />
              </Switch.Root>
              Notifications
            </label>
            <RadioGroup defaultValue="one">
              <Radio value="one">One</Radio>
              <Radio value="two">Two</Radio>
            </RadioGroup>
          </Form>
        </section>
        <section>
          <h2>Navigation and popups</h2>
          <div className="foundation-row">
            <Menu.Root>
              <Menu.Trigger render={<Button variant="secondary" />}>
                Menu
                <EllipsisIcon size={14} />
              </Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner sideOffset={4}>
                  <Menu.Popup>
                    <Menu.Item onClick={() => toast("Changes saved")}>
                      Save
                    </Menu.Item>
                    <Menu.Item disabled>Unavailable</Menu.Item>
                    <Menu.Separator />
                    <Menu.Item onClick={() => setAlert(true)}>
                      Delete…
                    </Menu.Item>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
            <Popover.Root>
              <Popover.Trigger render={<Button variant="secondary" />}>
                Popover
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Positioner sideOffset={4}>
                  <Popover.Popup>
                    <p className="menu-message">Display options</p>
                    <label className="menu-item">
                      <Checkbox defaultChecked />
                      Show tags
                    </label>
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>
            <Button variant="secondary" onClick={() => setDialog(true)}>
              Dialog
            </Button>
            <Button variant="secondary" onClick={() => setAlert(true)}>
              Confirm
            </Button>
            <Button variant="secondary" onClick={() => toast("Changes saved")}>
              Toast
            </Button>
            <Toggle>Pin</Toggle>
            <ToggleGroup defaultValue={["list"]}>
              <Toggle value="list">List</Toggle>
              <Toggle value="board">Board</Toggle>
            </ToggleGroup>
          </div>
          <Tabs.Root defaultValue="one">
            <Tabs.List aria-label="Example views">
              <Tabs.Tab value="one">Overview</Tabs.Tab>
              <Tabs.Tab value="two">Activity</Tabs.Tab>
            </Tabs.List>
            <Tabs.Panel value="one">
              <p className="menu-message">Overview content</p>
            </Tabs.Panel>
            <Tabs.Panel value="two">
              <p className="menu-message">Activity content</p>
            </Tabs.Panel>
          </Tabs.Root>
          <Disclosure title="Advanced options">
            <Input aria-label="Advanced name" placeholder="Optional name" />
          </Disclosure>
        </section>
        <section>
          <h2>Lists and feedback</h2>
          <div className="foundation-row">
            <Avatar>
              <AvatarFallback>AY</AvatarFallback>
            </Avatar>
            <Badge variant="secondary">Workspace</Badge>
            <Badge variant="secondary">Open</Badge>
            <Skeleton className="h-5 w-32" />
          </div>
          <Separator />
          <ContextMenu.Root>
            <ContextMenu.Trigger className="data-row">
              Right-click for actions
            </ContextMenu.Trigger>
            <ContextMenu.Portal>
              <ContextMenu.Positioner>
                <ContextMenu.Popup>
                  <ContextMenu.Item onClick={() => toast("Copied")}>
                    Copy
                  </ContextMenu.Item>
                </ContextMenu.Popup>
              </ContextMenu.Positioner>
            </ContextMenu.Portal>
          </ContextMenu.Root>
          <ScrollArea className="foundation-scroll">
            {Array.from({ length: 8 }, (_, i) => (
              <div className="data-row" key={i}>
                Issue {i + 1}
              </div>
            ))}
          </ScrollArea>
          <EmptyState
            icon={<InboxIcon size={28} />}
            title="No issues"
            description="Create an issue to get started."
          />
        </section>
        <section>
          <h2>Commands</h2>
          <CommandList
            items={options.map((o) => ({
              label: o.label,
              run: () => toast(o.label),
            }))}
            onSelect={(item) => item.run()}
          />
        </section>
      </div>
      {dialog && (
        <Dialog
          variant="compose"
          context="Workspace"
          title="New issue"
          onClose={() => setDialog(false)}
        >
          <DialogForm
            onSubmit={(e) => {
              e.preventDefault();
              setDialog(false);
            }}
          >
            <DialogBody>
              <Input
                variant="title"
                data-autofocus
                placeholder="Issue title"
                aria-label="Issue title"
              />
              <Textarea
                variant="plain"
                placeholder="Add description…"
                aria-label="Description"
              />
            </DialogBody>
            <DialogProperties>
              <Select
                variant="pill"
                aria-label="Status"
                defaultValue="backlog"
                options={[
                  { value: "backlog", label: "Backlog" },
                  { value: "active", label: "Active" },
                ]}
              />
              <Select
                variant="pill"
                aria-label="Priority"
                placeholder="Priority"
                icon={<EllipsisIcon />}
                options={[{ value: "high", label: "High" }]}
              />
              <PropertyChip icon={<InboxIcon />}>Labels</PropertyChip>
            </DialogProperties>
            <DialogFooter
              start={
                <DialogToggle
                  label="Create more"
                  checked={false}
                  onCheckedChange={() => {}}
                />
              }
            >
              <Button variant="secondary" onClick={() => setDialog(false)}>
                Cancel
              </Button>
              <Button type="submit">Create issue</Button>
            </DialogFooter>
          </DialogForm>
        </Dialog>
      )}
      {alert && (
        <ConfirmDialog
          title="Delete item?"
          description="This action removes the selected item."
          onClose={() => setAlert(false)}
          onConfirm={() => {
            setAlert(false);
            toast("Item deleted");
          }}
        />
      )}
    </section>
  );
}
