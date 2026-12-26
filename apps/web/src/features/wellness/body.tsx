import { useState, type ReactNode } from "react";
import { bodyMeasures, heightRange, type Sex } from "@newfront/domain";
import {
  sexOptions,
  useBody,
  useBodyEditor,
  useDetailsEditor,
  type DetailsEditor,
} from "@newfront/data/body";
import { todayKey } from "@newfront/data/days";
import { Button } from "@newfront/ui/components/button";
import { PlusIcon } from "@newfront/ui/components/icons";
import { Segmented } from "@newfront/ui/components/segmented";
import { Select } from "@newfront/ui/components/select";
import { Skeleton } from "@newfront/ui/components/skeleton";
import { FigureInput } from "@/components/amount";
import { DatePicker } from "@/components/date-picker";
import { Editor } from "@/features/dashboard/editors";
import { TrendChart } from "./trend-chart";

/** Weight, body fat and waist over the last year, with height beside them. */
export function BodyPanel() {
  const { query, body } = useBody();
  const [opened, setOpened] = useState<"measurements" | "details">();
  const close = () => setOpened(undefined);
  const prompt = (text: string, label: string, run: () => void) => (
    <div className="age-prompt">
      <p>{text}</p>
      <Button size="sm" variant="secondary" onClick={run}>
        {label}
      </Button>
    </div>
  );
  return (
    <>
      {body ? (
        <TrendChart
          label="Body"
          {...body.trend}
          selected={body.day}
          onSelect={body.pick}
          actions={
            <div className="body-tools">
              {body.measures.length > 1 && (
                <Segmented
                  aria-label="Measurement"
                  options={body.measures.map(({ id, label }) => ({
                    value: id,
                    label,
                  }))}
                  value={body.measure}
                  onValueChange={body.choose}
                />
              )}
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setOpened("measurements")}
              >
                {body.picked ? (
                  "Edit day"
                ) : (
                  <>
                    <PlusIcon size={14} />
                    Add
                  </>
                )}
              </Button>
            </div>
          }
        >
          <div className="body-facts">
            {body.facts.map(({ label, value }) => (
              <span key={label}>
                {label} <strong>{value}</strong>
              </span>
            ))}
            <Button
              size="xs"
              variant="ghost"
              onClick={() => setOpened("details")}
            >
              Personal details
            </Button>
          </div>
        </TrendChart>
      ) : (
        <section className="panel" data-series="body">
          <header className="card-head">
            <h2 className="card-label">Body</h2>
          </header>
          {body === null ? (
            prompt(
              "Follow your weight, body fat and waist over time.",
              "Add measurements",
              () => setOpened("measurements"),
            )
          ) : query.isError ? (
            prompt(
              "Couldn’t load your measurements.",
              "Try again",
              () => void query.refetch(),
            )
          ) : (
            <div role="status" aria-label="Loading measurements">
              <Skeleton className="h-12 w-1/3" />
            </div>
          )}
        </section>
      )}
      {opened === "measurements" && (
        <BodyEditor day={body?.picked ?? todayKey()} onClose={close} />
      )}
      {opened === "details" && <DetailsEditor onClose={close} />}
    </>
  );
}

/** What was measured on one day. Another day brings up its own record. */
function BodyEditor({ day, onClose }: { day: string; onClose: () => void }) {
  const editor = useBodyEditor(day, onClose);
  return (
    <Editor
      title="Body measurements"
      pending={editor.pending}
      error={editor.error}
      onClose={onClose}
      disabled={!editor.ready}
      remove={editor.remove && { label: "Delete", run: editor.remove }}
      onSubmit={editor.save}
    >
      <div className="figure-rows">
        {editor.fields.map(({ id, label, unit, ...field }, i) => (
          <label key={editor.day + id}>
            {label}
            <FigureInput {...field} label={label} autoFocus={!i} />
            <small>{unit}</small>
          </label>
        ))}
        <label>
          Date
          <DatePicker
            label="Date"
            max={todayKey()}
            value={editor.day}
            onChange={editor.setDay}
          />
        </label>
      </div>
    </Editor>
  );
}

/** The rows for what stays the same about the person. */
function DetailsRows({ editor }: { editor: DetailsEditor }) {
  const { details, change } = editor;
  return (
    <>
      <label>
        Birth date
        <DatePicker
          label="Birth date"
          startWith="year"
          max={todayKey()}
          value={details.birthDate}
          onChange={(birthDate) => change({ birthDate })}
          onClear={() => change({ birthDate: null })}
        />
      </label>
      <label>
        Sex
        <Select
          aria-label="Sex"
          value={details.sex ?? ""}
          options={[
            ...(details.sex ? [{ value: "", label: "Not set" }] : []),
            ...sexOptions,
          ]}
          onValueChange={(sex) => change({ sex: (sex as Sex) || null })}
        />
      </label>
      <label>
        Height
        <FigureInput
          label="Height"
          {...heightRange}
          placeholder="—"
          value={details.height ?? undefined}
          onChange={(height) => change({ height: height ?? null })}
        />
        <small>cm</small>
      </label>
    </>
  );
}

export function DetailsEditor({ onClose }: { onClose: () => void }) {
  const editor = useDetailsEditor(onClose);
  return (
    <Editor
      title="Personal details"
      pending={editor.pending}
      error={editor.error}
      onClose={onClose}
      onSubmit={editor.save}
    >
      <div className="figure-rows">
        <DetailsRows editor={editor} />
      </div>
      <p>Used for biological age, BMI and calorie estimates.</p>
    </Editor>
  );
}

const weightRange = bodyMeasures.find(({ id }) => id === "weight")!;
/** The body as it is today, with more rows below. */
export function BodyRows({
  editor,
  weight,
  onWeight,
  children,
}: {
  editor: DetailsEditor;
  weight: number | undefined;
  onWeight: (weight: number | undefined) => void;
  children: ReactNode;
}) {
  return (
    <div className="figure-rows">
      <DetailsRows editor={editor} />
      <label>
        Weight
        <FigureInput
          label="Weight"
          min={weightRange.min}
          max={weightRange.max}
          placeholder="—"
          value={weight}
          onChange={onWeight}
        />
        <small>kg</small>
      </label>
      {children}
    </div>
  );
}
