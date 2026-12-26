import type { PersonContent } from "@newfront/domain";
import { Checkbox } from "@newfront/ui/components/checkbox";
import { Input } from "@newfront/ui/components/input";
import { Textarea } from "@newfront/ui/components/textarea";
import { useBirthdayDraft } from "@newfront/data/people";
import { DatePicker } from "@/components/date-picker";
import { Editor } from "@/features/dashboard/editors";
import "./people.css";

export function PersonEditor({
  content,
  onSave,
  ...props
}: Omit<Parameters<typeof Editor>[0], "title" | "children" | "onSubmit"> & {
  /** Null for a new person. */
  content: PersonContent | null;
  onSave: (content: PersonContent) => void;
}) {
  const { birthday, yearKnown, toggleYear, picker } = useBirthdayDraft(
    content?.birthday,
  );
  return (
    <Editor
      {...props}
      title={content ? "Edit person" : "Add person"}
      onSubmit={(form) => {
        const text = (name: string) => String(form.get(name)).trim();
        onSave({
          name: text("name"),
          birthday,
          phone: text("phone"),
          email: text("email"),
          notes: text("notes"),
        });
      }}
    >
      <Input
        data-autofocus
        variant="title"
        name="name"
        aria-label="Name"
        placeholder="Name"
        autoComplete="off"
        required
        pattern=".*\S.*"
        maxLength={100}
        defaultValue={content?.name}
      />
      <div className="figure-rows">
        <div className="person-birthday" role="group" aria-label="Birthday">
          <span>Birthday</span>
          <label>
            <Checkbox checked={!yearKnown} onCheckedChange={toggleYear} />
            No year
          </label>
          <DatePicker label="Birthday" {...picker} />
        </div>
        <label>
          <span>Phone</span>
          <input
            name="phone"
            type="tel"
            autoComplete="off"
            placeholder="None"
            maxLength={40}
            defaultValue={content?.phone}
          />
        </label>
        <label>
          <span>Email</span>
          <input
            name="email"
            type="email"
            autoComplete="off"
            placeholder="None"
            maxLength={254}
            defaultValue={content?.email}
          />
        </label>
      </div>
      <Textarea
        name="notes"
        aria-label="Notes"
        placeholder="Notes"
        maxLength={5000}
        defaultValue={content?.notes}
      />
    </Editor>
  );
}
