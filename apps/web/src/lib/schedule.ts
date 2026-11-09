import type { Trigger } from "@/types/workspace";
function values(field: string, min: number, max: number) {
  const result = new Set<number>();
  for (const part of field.split(",")) {
    const [range, stepText] = part.split("/");
    const step = stepText === undefined ? 1 : Number(stepText);
    if (!Number.isInteger(step) || step < 1) throw Error("Invalid cron step");
    const [startText, endText] = range!.split("-");
    const start = range === "*" ? min : Number(startText),
      end =
        range === "*" ? max : endText === undefined ? start : Number(endText);
    if (
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < min ||
      end > max ||
      end < start
    )
      throw Error("Invalid cron range");
    for (let n = start; n <= end; n += step) result.add(n);
  }
  return result;
}
export function validCron(cron: string) {
  try {
    const fields = cron.trim().split(/\s+/);
    if (fields.length !== 5) return false;
    [
      [0, 59],
      [0, 23],
      [1, 31],
      [1, 12],
      [0, 7],
    ].forEach(([min, max], i) => values(fields[i]!, min!, max!));
    return true;
  } catch {
    return false;
  }
}
export function scheduleMatches(
  trigger: Extract<Trigger, { type: "schedule" }>,
  at: string,
) {
  if (!validCron(trigger.cron)) return false;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: trigger.timezone,
    minute: "numeric",
    hour: "numeric",
    hourCycle: "h23",
    day: "numeric",
    month: "numeric",
    weekday: "short",
  }).formatToParts(new Date(at));
  const get = (type: string) => parts.find((p) => p.type === type)?.value || "";
  const f = trigger.cron.trim().split(/\s+/);
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(
    get("weekday"),
  );
  const dom = values(f[2]!, 1, 31).has(Number(get("day"))),
    dow = values(f[4]!, 0, 7);
  const weekdayMatch = dow.has(weekday) || (weekday === 0 && dow.has(7));
  return (
    values(f[0]!, 0, 59).has(Number(get("minute"))) &&
    values(f[1]!, 0, 23).has(Number(get("hour"))) &&
    values(f[3]!, 1, 12).has(Number(get("month"))) &&
    (f[2] !== "*" && f[4] !== "*" ? dom || weekdayMatch : dom && weekdayMatch)
  );
}
