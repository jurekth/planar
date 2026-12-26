import type { ReactNode } from "react";
import type { Activity, Change } from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import { Dialog } from "@newfront/ui/components/dialog";
import { Input } from "@newfront/ui/components/input";
import { Segmented } from "@newfront/ui/components/segmented";
import { Select } from "@newfront/ui/components/select";
import { habitTypes, useHabitDraft } from "@newfront/data/habit-draft";
import { FigureInput } from "@/components/amount";
import { ColorPicker } from "@/components/color-picker";
import { IconPicker } from "./icon-picker";
import "./editors.css";

type Props = {
  pending: boolean;
  error: string | null;
  onClose: () => void;
};
export function Editor({
  title,
  children,
  onClose,
  pending,
  error,
  onSubmit,
  remove,
  disabled,
  saveLabel = "Save",
  ready = false,
  archive,
}: Props & {
  title: string;
  saveLabel?: string;
  /** The values usually need no change, so saving takes the focus. */
  ready?: boolean;
  children: ReactNode;
  onSubmit: (form: FormData) => void;
  remove?: { label: string; run: () => void; disabled?: boolean };
  disabled?: boolean;
  archive?: () => void;
}) {
  return (
    <Dialog
      pending={pending}
      title={title}
      size="sm"
      onClose={onClose}
      footer={
        <>
          {remove && (
            <Button
              className="editor-remove"
              variant="ghost"
              disabled={pending || remove.disabled}
              onClick={remove.run}
            >
              {remove.label}
            </Button>
          )}
          {archive && (
            <Button variant="ghost" disabled={pending} onClick={archive}>
              Archive
            </Button>
          )}
          <Button variant="ghost" disabled={pending} onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="activity-editor"
            data-autofocus={ready || undefined}
            disabled={pending || disabled}
          >
            {pending ? "Saving…" : saveLabel}
          </Button>
        </>
      }
    >
      <form
        id="activity-editor"
        className="time-editor"
        onSubmit={(e) => {
          e.preventDefault();
          if (!pending && !disabled) onSubmit(new FormData(e.currentTarget));
        }}
      >
        {children}
        {error && <p role="alert">{error}</p>}
      </form>
    </Dialog>
  );
}
export function Configure({
  item,
  items,
  unused = false,
  onSave,
  ...props
}: Props & {
  item: Activity | null;
  items: Activity[];
  /** Without entries, so it can be removed rather than only archived. */
  unused?: boolean;
  onSave: (change: Change, position?: string) => void;
}) {
  const { draft, ready, full, ...form } = useHabitDraft(item, items);
  return (
    <Editor
      {...props}
      title={item ? "Edit habit" : "New habit"}
      disabled={!ready}
      remove={
        item && unused
          ? {
              label: "Remove",
              run: () => onSave({ previous: item, next: null }),
            }
          : undefined
      }
      archive={
        item
          ? () => onSave({ previous: item, next: { ...item, archived: true } })
          : undefined
      }
      onSubmit={(data) =>
        onSave(
          { previous: item, next: draft },
          data.get("position")?.toString(),
        )
      }
    >
      <div className="editor-name" data-color={draft.color}>
        <IconPicker
          value={draft.icon}
          onChange={form.setIcon}
          disabled={props.pending}
        />
        <Input
          data-autofocus
          aria-label="Name"
          variant="title"
          required
          maxLength={40}
          value={form.name}
          onChange={(e) => form.setName(e.target.value)}
          placeholder="Name"
        />
      </div>
      <div className="editor-row">
        Color
        <ColorPicker
          value={draft.color}
          onChange={form.setColor}
          disabled={props.pending}
        />
      </div>
      {/* Saved entries depend on the type and unit, so both stay fixed. */}
      {!item && (
        <Segmented
          aria-label="Type"
          options={habitTypes}
          value={draft.kind}
          onValueChange={form.setKind}
        />
      )}
      {full.shown && (
        <div className="figure-rows">
          {!item && (
            <label>
              Unit
              <input
                maxLength={12}
                value={form.unit}
                onChange={(e) => form.setUnit(e.target.value)}
                placeholder="km, pages, glasses…"
              />
            </label>
          )}
          <label>
            Full color at
            <FigureInput
              key={draft.kind}
              label="Full color at"
              value={full.value}
              onChange={full.onChange}
              time={full.time}
              max={full.max}
              required
            />
            {draft.unit && <small>{draft.unit}</small>}
          </label>
        </div>
      )}
      {item && items.length > 1 && (
        <label className="editor-row">
          Position
          <Select
            name="position"
            aria-label="Position"
            defaultValue={item.id}
            options={items.map((a, i) => ({
              value: a.id,
              label: String(i + 1),
            }))}
          />
        </label>
      )}
    </Editor>
  );
}
