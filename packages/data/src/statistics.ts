export const mean = (values: number[]) =>
  values.reduce((a, b) => a + b, 0) / values.length;

export function deviation(values: number[]) {
  const center = mean(values);
  return Math.sqrt(mean(values.map((value) => (value - center) ** 2)));
}

/** What was recorded of one measure. */
export const recordedOf = <R>(rows: R[], of: (row: R) => number | null) =>
  rows.flatMap((row) => of(row) ?? []);

/** Averages what was recorded; a dash stands for no records. */
export const average = (values: number[], format: (value: number) => string) =>
  values.length ? format(mean(values)) : "—";
