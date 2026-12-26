import {
  bodyMeasures,
  heartPartMinutes,
  placeName,
  placeOf,
  themeOption,
} from "@newfront/domain";
import { useState } from "react";
import { ageMethods } from "./biological-age";
import { sexLabels } from "./body";
import { todayKey } from "./days";
import { client } from "./orpc";
import { birthdayLabel } from "./people";
import { clock } from "./vitals";
import { useProductWorkspace } from "./workspace";

type PersonalData = Awaited<ReturnType<typeof client.data.export>>;
function csvField(value: string | number) {
  let text = String(value);
  if (/^[\s\uFEFF]*[=+@-]/.test(text) || /^[\t\r\n]/.test(text))
    text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}
const sourceNames = { demo: "Demo Health", google: "Google Health" };
function csv(data: PersonalData) {
  const rows: (string | number)[][] = [
    ["Date", "Source", "Record", "Unit", "Value", "Details"],
  ];
  if (data.profile.birthDate)
    rows.push([data.profile.birthDate, "Profile", "Birth date", "", "", ""]);
  if (data.profile.sex)
    rows.push(["", "Profile", "Sex", "", sexLabels[data.profile.sex], ""]);
  if (data.profile.height)
    rows.push(["", "Profile", "Height", "cm", data.profile.height, ""]);
  rows.push([
    "",
    "Profile",
    "Biological age method",
    "",
    ageMethods[data.profile.ageMethod].label,
    "",
  ]);
  rows.push([
    "",
    "Profile",
    "Theme",
    "",
    themeOption(data.profile.theme).label,
    "",
  ]);
  for (const [id, goal] of Object.entries(data.profile.goals ?? {}))
    rows.push([
      "",
      "Profile",
      `Daily ${id} goal`,
      id === "energy" ? "kcal" : "g",
      goal,
      "",
    ]);
  for (const row of data.activities.rows)
    for (const item of data.activities.items) {
      const value = row.totals[item.id];
      if (value !== undefined)
        rows.push([
          row.day,
          "Activity",
          item.name,
          item.kind === "time" ? "minutes" : (item.unit ?? ""),
          value,
          JSON.stringify({
            id: item.id,
            kind: item.kind,
            archived: item.archived,
          }),
        ]);
    }
  const units: Record<string, string> = {
    sleepMinutes: "minutes",
    remMinutes: "minutes",
    deepMinutes: "minutes",
    awakeMinutes: "minutes",
    bedtimeMinutes: "minutes after midnight",
    hrv: "ms",
    restingHeartRate: "bpm",
    steps: "steps",
    activeMinutes: "minutes",
    recovery: "/100",
    strain: "/21",
    stress: "/100",
  };
  const demo = data.health.connection?.provider === "demo";
  const source = demo ? sourceNames.demo : sourceNames.google;
  for (const { day, stages, ...measures } of data.health.readings) {
    for (const [metric, value] of Object.entries(measures))
      if (value !== null)
        rows.push([
          day,
          source,
          metric,
          units[metric]!,
          value,
          demo ? "Synthetic sample" : "",
        ]);
    if (stages)
      rows.push([day, source, "stages", "", "", JSON.stringify(stages)]);
  }
  for (const { day, parts } of data.health.heart)
    rows.push([
      day,
      source,
      `Heart rate every ${heartPartMinutes} minutes (low, average, high)`,
      "bpm",
      "",
      JSON.stringify(parts),
    ]);
  for (const { day, source: from, content } of data.records) {
    const source = from && sourceNames[from];
    if (content.kind === "meal")
      rows.push([
        day,
        source || "Meal",
        content.name,
        "",
        content.slot,
        JSON.stringify({
          nutrients: content.nutrients,
          portion: content.portion,
        }),
      ]);
    else if (content.kind === "workout") {
      const { name, minutes, kind: _, ...details } = content;
      rows.push([
        day,
        source || "Workout",
        name,
        "minutes",
        minutes,
        JSON.stringify(details),
      ]);
    } else if (content.kind === "body") {
      for (const { id, label, unit } of bodyMeasures) {
        const value = content[id];
        if (value !== null)
          rows.push([day, source || "Body", label, unit, value, ""]);
      }
    } else
      rows.push([
        day,
        source || "Clinical",
        content.name,
        content.unit,
        content.value,
        JSON.stringify({ low: content.low, high: content.high }),
      ]);
  }
  for (const { content } of data.dishes)
    rows.push([
      "",
      content.kind === "meal" ? "Saved meal" : "Recipe",
      content.name,
      "servings",
      content.kind === "meal" ? "" : content.servings,
      JSON.stringify(content.foods),
    ]);
  for (const { content } of data.events) {
    const { day, title, minute, ...details } = content;
    rows.push([
      day,
      "Calendar",
      title,
      "",
      details.allDay ? "All day" : clock(minute),
      JSON.stringify(details),
    ]);
  }
  for (const { content } of data.projects)
    rows.push([
      "",
      "Project",
      content.title,
      "",
      "",
      JSON.stringify(
        content.milestones.map(({ title, due }) => ({ title, due })),
      ),
    ]);
  for (const { content } of data.todos) {
    const place = placeOf(content.project, data.projects);
    rows.push([
      content.due ?? "",
      "Todo",
      content.title,
      "",
      content.done ? "Done" : "Open",
      JSON.stringify({
        done: content.done,
        urgency: content.urgency,
        project: place && placeName(place),
        notes: content.notes,
        subtodos: content.subtodos,
        repeat: content.repeat?.every ?? null,
      }),
    ]);
  }
  for (const { content } of data.people) {
    const { name, birthday, ...details } = content;
    rows.push([
      "",
      "People",
      name,
      "",
      birthday ? birthdayLabel(birthday) : "",
      JSON.stringify({ birthday, ...details }),
    ]);
  }
  for (const { content } of data.goals) {
    const { measure, target, span } = content;
    rows.push([
      "from" in span ? (span.due ?? "") : "",
      "Goal",
      measure.kind === "habit"
        ? (data.activities.items.find(({ id }) => id === measure.id)?.name ??
          "")
        : measure.of,
      "",
      target,
      JSON.stringify({ measure, ...span }),
    ]);
  }
  return (
    "\uFEFF" +
    rows.map((row) => row.map(csvField).join(",")).join("\r\n") +
    "\r\n"
  );
}

export type ExportFormat = "csv" | "json";
export type ExportFile = {
  name: string;
  /** Its content type. */
  type: string;
  text: string;
};

/** Gathers everything the account recorded into a file, which `deliver` hands over. */
export function useDataExport(
  deliver: (file: ExportFile) => void | Promise<void>,
  /** Said once it has been handed over, where that isn't plain to see. */
  delivered = "",
) {
  const { workspaceId } = useProductWorkspace();
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState("");
  const [failed, setFailed] = useState(false);
  return {
    pending,
    failed,
    status: pending ? "Preparing download…" : status || "All workspace data.",
    async run(format: ExportFormat) {
      setPending(true);
      setStatus("");
      setFailed(false);
      try {
        const data = await client.data.export({ workspaceId });
        await deliver({
          name: `planar-${todayKey()}.${format}`,
          type:
            format === "csv" ? "text/csv;charset=utf-8" : "application/json",
          text:
            format === "csv"
              ? csv(data)
              : JSON.stringify(
                  {
                    formatVersion: 1,
                    exportedAt: new Date().toISOString(),
                    ...data,
                  },
                  null,
                  2,
                ),
        });
        setStatus(delivered);
      } catch {
        setFailed(true);
        setStatus("Couldn’t export. Try again.");
      } finally {
        setPending(false);
      }
    },
  };
}
