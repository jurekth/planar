import {
  bodyMassIndex,
  bodyMeasures,
  type BodyMeasure,
  type BodyMeasureId,
  type Profile,
  type Sex,
} from "@newfront/domain";
import { useState } from "react";
import { formatDay, offsetDay, todayKey } from "./days";
import { useProfile, useProfileEditor } from "./profile";
import { recordId, useRecordsOf, useSaveRecord } from "./records";
import type { Trend } from "./trend";

export const sexLabels: Record<Sex, string> = {
  female: "Female",
  male: "Male",
};
export const sexOptions = (Object.keys(sexLabels) as Sex[]).map((value) => ({
  value,
  label: sexLabels[value],
}));
const figure = (value: number, unit: string) =>
  value.toLocaleString("en-US", { maximumFractionDigits: 1 }) +
  (unit === "%" ? unit : " " + unit);

/** The birth date, sex and height that are known, in words. */
export const describeDetails = ({ birthDate, sex, height }: Profile) =>
  [
    birthDate && formatDay(birthDate),
    sex && sexLabels[sex],
    height && figure(height, "cm"),
  ]
    .filter(Boolean)
    .join(" · ");

/** The body measurements of the last year, one measure at a time. */
export function useBody() {
  const query = useRecordsOf("body");
  const height = useProfile().data?.height;
  const [chosen, choose] = useState<BodyMeasureId>("weight");
  const [picked, pick] = useState<string>();
  const records = query.data;
  if (!records) return { query, body: undefined };
  const from = offsetDay(todayKey(), -365);
  const recent = records.filter(({ day }) => day > from).toReversed();
  const pointsOf = (id: BodyMeasureId) =>
    recent.flatMap(({ day, content }) => {
      const value = content[id];
      return value === null ? [] : [{ day, value }];
    });
  const measures = bodyMeasures.filter(({ id }) => pointsOf(id).length);
  const measure: BodyMeasure | undefined =
    measures.find(({ id }) => id === chosen) ?? measures[0];
  if (!measure) return { query, body: null };
  const points = pointsOf(measure.id);
  const weight = pointsOf("weight").at(-1)?.value;
  const trend: Trend = {
    points,
    series: "body",
    format: (value) => figure(value, measure.unit),
    span: "1y",
  };
  return {
    query,
    body: {
      label: measure.label,
      measure: measure.id,
      measures,
      choose(id: BodyMeasureId) {
        choose(id);
        pick(undefined);
      },
      trend,
      /** The day read out: the one picked, or else the latest. */
      day: points.find(({ day }) => day === picked)?.day ?? points.at(-1)!.day,
      picked,
      pick,
      facts: [
        ...(height ? [{ label: "Height", value: figure(height, "cm") }] : []),
        ...(height && weight
          ? [{ label: "BMI", value: bodyMassIndex(weight, height).toFixed(1) }]
          : []),
      ],
    },
  };
}

type Measured = Partial<Record<BodyMeasureId, number>>;
/** Records what was measured on a day, or changes it where the day has a record. */
export function useBodyEditor(opened: string, onSaved: () => void) {
  const records = useRecordsOf("body").data ?? [];
  const { write, pending, error, reset } = useSaveRecord();
  const [day, setDay] = useState(opened);
  const [draft, setDraft] = useState<Measured>({});
  const record = records.find((r) => r.day === day);
  const last = (id: BodyMeasureId) =>
    records.find((r) => r.day < day && r.content[id] !== null)?.content[id];
  const values: Measured = Object.fromEntries(
    bodyMeasures.map(({ id }) => [
      id,
      id in draft ? draft[id] : (record?.content[id] ?? undefined),
    ]),
  );
  const run = (next: Parameters<typeof write>[2]) =>
    void write(record?.id ?? recordId(), record ?? null, next).then(
      onSaved,
      // The open dialog shows the error.
      () => undefined,
    );
  return {
    day,
    setDay(next: string) {
      reset();
      setDay(next);
      setDraft({});
    },
    fields: bodyMeasures.map((measure) => ({
      ...measure,
      value: values[measure.id],
      /** The value before this day, to compare with. */
      placeholder: last(measure.id)?.toLocaleString("en-US") ?? "—",
      onChange: (value: number | undefined) =>
        setDraft({ ...draft, [measure.id]: value }),
    })),
    ready: bodyMeasures.some(({ id }) => values[id] !== undefined),
    save: () =>
      run({
        day,
        content: {
          kind: "body",
          weight: values.weight ?? null,
          bodyFat: values.bodyFat ?? null,
          waist: values.waist ?? null,
        },
      }),
    remove: record && (() => run(null)),
    pending,
    error,
  };
}

/** Records today's weight and keeps the day's other measurements. */
export function useSaveWeight() {
  const records = useRecordsOf("body").data;
  const { write, pending, error } = useSaveRecord();
  const latest = records?.find(({ content }) => content.weight !== null);
  return {
    loaded: !!records,
    latest: latest?.content.weight ?? undefined,
    /** Writes nothing where the weight hasn't changed. */
    async save(weight: number) {
      if (weight === latest?.content.weight) return;
      const day = todayKey();
      const record = records?.find((r) => r.day === day);
      await write(record?.id ?? recordId(), record ?? null, {
        day,
        content: {
          ...(record?.content ?? { kind: "body", bodyFat: null, waist: null }),
          weight,
        },
      });
    },
    pending,
    error,
  };
}

/** Edits what stays the same about the person. */
export function useDetailsEditor(onSaved: () => void) {
  const { profile, save, pending, error } = useProfileEditor(onSaved);
  const [changes, setChanges] = useState<
    Partial<Pick<Profile, "birthDate" | "sex" | "height">>
  >({});
  return {
    details: {
      birthDate: profile?.birthDate ?? null,
      sex: profile?.sex ?? null,
      height: profile?.height ?? null,
      ...changes,
    },
    change: (part: typeof changes) => setChanges({ ...changes, ...part }),
    save: () => save(changes),
    pending,
    error,
  };
}
export type DetailsEditor = ReturnType<typeof useDetailsEditor>;
