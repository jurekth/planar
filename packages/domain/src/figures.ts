import { roundAmount } from "./values";

/** How durations and quantities are written and read. */
export function duration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest}m`;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

/** Reads "45", "45m", "1h 30m", "1.5h" or "1:30" as minutes. */
export function parseDuration(text: string) {
  const clock = /^(\d{1,2}):([0-5]?\d)$/.exec(text);
  if (clock) return Number(clock[1]) * 60 + Number(clock[2]);
  const parts =
    /^(?:(\d+(?:\.\d+)?)\s*h[a-z]*)?\s*(?:(\d+)\s*(?:m[a-z]*)?)?$/i.exec(text);
  return (
    parts && Math.round(Number(parts[1] ?? 0) * 60) + Number(parts[2] ?? 0)
  );
}
/** Accepts grouped thousands and a decimal comma. */
export function parseNumber(text: string) {
  const plain = /^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(text)
    ? text.replaceAll(",", "")
    : text.replace(",", ".");
  return /^-?(\d+\.?\d*|\.\d+)$/.test(plain) ? Number(plain) : null;
}

export const formatNumber = (value: number) =>
  value.toLocaleString("en-US", { maximumFractionDigits: 6 });
/** Reads a typed amount, or minutes where `time` is set. Empty text has neither result. */
export function readFigure(
  typed: string,
  { time = false, min = 0, max }: { time?: boolean; min?: number; max: number },
): { value?: number; problem?: string } {
  const text = typed.trim();
  if (!text) return {};
  const format = time ? duration : formatNumber;
  const value = (time ? parseDuration : parseNumber)(text);
  if (value === null)
    return {
      problem: time ? "Enter a time, like 45m or 1h 30m." : "Enter a number.",
    };
  if (value > max) return { problem: `Enter up to ${format(max)}.` };
  if (value < min) return { problem: `Enter at least ${format(min)}.` };
  return { value };
}

/** A round step that crosses `reach` in some twenty to a hundred moves. */
export function stepFor(reach: number, whole: boolean) {
  const part = reach / 20;
  const power = 10 ** Math.floor(Math.log10(part));
  const step = part >= 5 * power ? 5 * power : power;
  return Math.max(whole ? 1 : 0.001, roundAmount(step));
}
