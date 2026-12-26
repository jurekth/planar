import type { Entries, HealthReading, SleepStage, Sport } from "./index";

const dayMs = 86_400_000;
export const sampleDate = (day: number) =>
  new Date(day * dayMs).toISOString().slice(0, 10);
export const sampleDayNumber = (date: string) =>
  Date.parse(date + "T00:00:00Z") / dayMs;

// Each stream is keyed by calendar day so pagination and repeat syncs agree.
export function sampleRandom(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let n = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    n ^= n + Math.imul(n ^ (n >>> 7), 61 | n);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (x: number, min: number, max: number) =>
  Math.min(max, Math.max(min, Math.round(x)));

/** Whole minutes in proportion to the weights, adding up to the total. */
function share(total: number, weights: number[]) {
  const sum = weights.reduce((a, b) => a + b, 0);
  let reached = 0;
  let given = 0;
  return weights.map((weight) => {
    reached += weight;
    const minutes = Math.round((total * reached) / sum) - given;
    given += minutes;
    return minutes;
  });
}
/** Cycles of about 95 minutes, with deep sleep early and REM towards morning. */
function sampleStages(
  day: number,
  totals: Record<SleepStage, number>,
): HealthReading["stages"] {
  const rand = sampleRandom(day + 300000);
  const asleep = totals.light + totals.deep + totals.rem;
  const cycles = Array.from(
    { length: Math.max(2, Math.round(asleep / 95)) },
    (_, i) => i,
  );
  const vary = () => 0.7 + rand() * 0.6;
  const deep = share(
    totals.deep,
    cycles.map((i) => 0.45 ** i * vary()),
  );
  const rem = share(
    totals.rem,
    cycles.map((i) => (i + 0.5) * vary()),
  );
  const light = share(
    totals.light,
    cycles.flatMap(() => [vary(), vary()]),
  );
  // Falling asleep, then waking briefly between cycles.
  const awake = share(totals.awake, [1, ...cycles.map(() => rand() ** 2)]);
  return [
    { stage: "awake" as const, minutes: awake[0]! },
    ...cycles.flatMap((i) => [
      { stage: "light" as const, minutes: light[2 * i]! },
      { stage: "deep" as const, minutes: deep[i]! },
      { stage: "light" as const, minutes: light[2 * i + 1]! },
      { stage: "rem" as const, minutes: rem[i]! },
      { stage: "awake" as const, minutes: awake[i + 1]! },
    ]),
  ].filter(({ minutes }) => minutes > 0);
}

// A fictional routine. Some weeks are quieter, and some nights run late.
// Times are minutes relative to midnight on the day the person wakes up.
export function sampleDay(day: number, minute = 1440) {
  const rand = sampleRandom(day);
  const scatter = (width: number) => (rand() + rand() + rand() - 1.5) * width;
  const weekday = new Date(day * dayMs).getUTCDay();
  const weekend = weekday === 6 || weekday === 0;
  const week = sampleRandom(Math.floor((day + 3) / 7) + 100000);
  const busy = week() < 0.21;
  const routine = week();
  const late = rand() < (weekend ? 0.23 : 0.09);
  const bedtime = Math.round(
    (weekend ? -5 : -49) + (late ? 78 : 0) + (busy ? 23 : 0) + scatter(52),
  );
  const wake = Math.round(
    (weekend ? 505 : 420) +
      (late && weekend ? 35 : 0) +
      scatter(weekend ? 66 : 30),
  );
  const awakeMinutes = clamp(27 + scatter(22) + (busy ? 9 : 0), 7, 75);
  const sleepMinutes = wake - bedtime - awakeMinutes;
  const rested = (sleepMinutes - 435) / 55 - (awakeMinutes - 27) / 48;
  const recovery = clamp(
    73 + rested * 11 + scatter(18) - (busy ? 9 : 0),
    18,
    98,
  );

  const workout = rand() < (busy ? 0.27 : 0.52) + (recovery - 70) / 200;
  const training = !workout
    ? null
    : weekend && rand() < 0.37
      ? "climbing"
      : rand() < ([1, 3, 5].includes(weekday) ? 0.75 : 0.26)
        ? "gym"
        : "running";
  const distance =
    training === "running"
      ? clamp((weekend ? 72 : 47) + scatter(28), 22, 125) / 10
      : 0;
  const duration = distance
    ? Math.round(distance * (5.5 + rand() * 1.5))
    : training === "climbing"
      ? Math.round(90 + scatter(30))
      : Math.round(55 + scatter(20));
  const workoutEnd = Math.round((weekend ? 820 : 1140) + scatter(95));
  const done = training && minute >= workoutEnd ? training : null;
  const run = done ? distance : 0;
  const elapsed = Math.max(0, Math.min(1, (minute - wake) / (1300 - wake)));
  const walking = Math.round(
    clamp((weekend ? 7300 : 5900) + scatter(4300), 1250, 15000) * elapsed,
  );
  const steps = walking + Math.round(run * (980 + rand() * 180));
  const activeMinutes =
    Math.round(walking / (170 + rand() * 160)) + (done ? duration : 0);
  const remMinutes = Math.round(sleepMinutes * (0.21 + scatter(0.048)));
  const deepMinutes = Math.round(sleepMinutes * (0.16 + scatter(0.045)));
  const health: HealthReading = {
    day: sampleDate(day),
    sleepMinutes,
    awakeMinutes,
    bedtimeMinutes: (bedtime + 1440) % 1440,
    remMinutes,
    deepMinutes,
    stages: sampleStages(day, {
      awake: awakeMinutes,
      light: sleepMinutes - remMinutes - deepMinutes,
      deep: deepMinutes,
      rem: remMinutes,
    }),
    recovery,
    steps,
    activeMinutes,
    hrv: Math.round(51 + (recovery - 70) * 0.45 + scatter(10)),
    restingHeartRate: Math.round(56 - (recovery - 70) * 0.14 + scatter(4)),
    strain:
      clamp(28 + activeMinutes * 1.05 + run * 4 + scatter(12), 10, 205) / 10,
    stress: clamp(
      (busy ? 57 : weekend ? 32 : 43) - rested * 5 + scatter(23),
      8,
      92,
    ),
  };
  const entries: Entries = {};
  const missed =
    rand() < (busy ? 0.18 : 0.04) ||
    sampleRandom(Math.floor(day / 3) + 200000)() < 0.03;
  if (!missed && minute >= wake) {
    if (rand() < 0.96) entries.Sleep = sleepMinutes;
    if (minute > wake + 30 && rand() < 0.97) entries.steps = steps;
    if (done) entries[done] = run || 1;
    if (minute >= wake + 30 && rand() < 0.25 + routine * 0.42)
      entries.meditation = 1;
    if (minute >= 1130 && rand() < (busy ? 0.22 : 0.48))
      entries.Learning = 15 * clamp(3 + scatter(3), 1, 8);
    if (minute >= 1270 && rand() < 0.4 + routine * 0.4)
      entries.reading = 5 * clamp(6 + scatter(5), 2, 16);
    const energy = clamp(3.3 + (recovery - 70) / 27 + scatter(1.45), 1, 5);
    if (minute >= 720 && rand() < 0.76) entries.energy = energy;
    if (minute >= 1080 && rand() < 0.88)
      entries.mood = clamp(
        3.5 + (energy - 3) * 0.3 + (weekend ? 0.3 : 0) + scatter(1.7),
        1,
        5,
      );
  }
  return {
    entries,
    health,
    wake,
    workout: done && {
      sport: (done === "gym" ? "strength" : done) satisfies Sport as Sport,
      start: workoutEnd - duration,
      minutes: duration,
      distance: run || null,
    },
  };
}
