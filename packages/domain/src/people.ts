import { z } from "zod";

/** The year is null when it isn't known. */
export const birthday = z
  .object({
    year: z.int().min(1900).nullable(),
    month: z.int().min(1).max(12),
    day: z.int().min(1).max(31),
  })
  .refine(({ year, month, day }) => {
    // A leap year, so February 29 is accepted without a year.
    const date = new Date(Date.UTC(year ?? 2000, month - 1, day));
    return (
      date.getUTCMonth() === month - 1 &&
      (year === null || date.getTime() <= Date.now())
    );
  });
export type Birthday = z.infer<typeof birthday>;
export const personContent = z.object({
  name: z.string().trim().min(1).max(100),
  birthday: birthday.nullable(),
  phone: z.string().trim().max(40),
  email: z.union([z.literal(""), z.email().max(254)]),
  notes: z.string().trim().max(5000),
});
export type PersonContent = z.infer<typeof personContent>;
export const person = z.object({
  id: z.uuid(),
  version: z.uuid(),
  content: personContent,
});
export type Person = z.infer<typeof person>;

/**
 * The first birthday on or after `today`, and the age it brings if the year is
 * known. February 29 falls on February 28 in other years.
 */
export function nextBirthday({ year, month, day }: Birthday, today: string) {
  const on = (year: number) => {
    const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
    return [year, month, Math.min(day, last)]
      .map((part) => String(part).padStart(2, "0"))
      .join("-");
  };
  const current = Number(today.slice(0, 4));
  const next = on(current) >= today ? current : current + 1;
  return { day: on(next), age: year === null ? null : next - year };
}
