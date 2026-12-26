import {
  heartPartMinutes,
  heartParts,
  sampleDate,
  sampleDay,
  sampleDayNumber,
  sampleRandom,
  type HeartDay,
  type HeartPart,
  type SleepStage,
  type Sport,
} from "@newfront/domain";

/** How far above the resting rate each stage of sleep and each sport settles. */
const asleep: Record<SleepStage, number> = {
  deep: -1,
  light: 3,
  rem: 7,
  awake: 13,
};
const training: Partial<Record<Sport, number>> = {
  running: 98,
  climbing: 58,
  strength: 62,
};

/** One day that agrees with the sample's sleep, workout and resting heart rate. */
function heartOn(number: number, until: number): HeartDay {
  const { health, wake, workout } = sampleDay(number);
  const tonight = sampleDay(number + 1);
  const rand = sampleRandom(number + 700000);
  const resting = health.restingHeartRate!;
  const stages = (health.stages ?? []).toReversed();
  /** The stage at a time before waking up, or awake before going to bed. */
  const stageAt = (minute: number) => {
    let start = wake;
    for (const { stage, minutes } of stages) {
      start -= minutes;
      if (minute >= start) return stage;
    }
    return "awake";
  };
  const bedtime = tonight.health.bedtimeMinutes!;
  // Going to bed after midnight belongs to the next day.
  const sleepsAt = bedtime < 720 ? 1440 : bedtime;
  const charging = wake + 30 + Math.floor(rand() * 60);
  let rate = resting + 4;
  let stir = 0;
  const parts = Array.from({ length: heartParts }, (_, i): HeartPart | null => {
    const minute = i * heartPartMinutes;
    // Moving about comes and goes over a quarter of an hour or so.
    stir = stir * 0.72 + (rand() - 0.42) * 11;
    const [chance, spread] = [rand(), rand()];
    const active =
      workout && minute >= workout.start - 5
        ? minute < workout.start + workout.minutes
          ? "training"
          : minute < workout.start + workout.minutes + 40
            ? "recovering"
            : null
        : null;
    const sleeping = minute < wake || minute >= sleepsAt;
    const target = sleeping
      ? resting + asleep[minute < wake ? stageAt(minute) : "light"]
      : active === "training"
        ? resting + (training[workout!.sport] ?? 50) + stir * 0.8
        : resting + 19 + Math.max(-7, stir) + (chance < 0.05 ? 16 : 0);
    rate += (target - rate) * (active === "recovering" ? 0.35 : 0.55);
    if (minute + heartPartMinutes > until) return null;
    // Off the wrist to charge.
    if (minute >= charging && minute < charging + 25) return null;
    const width = sleeping ? 1.5 : active === "training" ? 6 : 5;
    const average = Math.round(rate);
    return [
      Math.round(rate - width * (0.5 + spread * 0.7)),
      average,
      Math.round(rate + width * (0.6 + chance * 1.1)),
    ];
  });
  return { day: sampleDate(number), parts };
}

export function sampleHeart(
  from: string,
  through: string,
  minute: number,
): HeartDay[] {
  const last = sampleDayNumber(through);
  const days: HeartDay[] = [];
  for (let day = sampleDayNumber(from); day <= last; day++)
    days.push(heartOn(day, day === last ? minute : 1440));
  return days;
}
