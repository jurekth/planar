import { maxSubtodos, type Subtodo } from "@newfront/domain";
import { Checkbox } from "@newfront/ui/components/checkbox";
import { LineEditor } from "./line-editor";

export function SubtodoEditor({
  subtodos,
  onChange,
}: {
  subtodos: Subtodo[];
  onChange: (subtodos: Subtodo[]) => void;
}) {
  return (
    <LineEditor
      noun="subtodo"
      lines={subtodos}
      onChange={onChange}
      blank={{ done: false }}
      max={maxSubtodos}
      maxLength={200}
      isDone={({ done }) => done}
      before={({ title, done }, update) => (
        <Checkbox
          aria-label={`Complete ${title || "subtodo"}`}
          checked={done}
          onCheckedChange={(checked) => update({ done: checked })}
        />
      )}
    />
  );
}
