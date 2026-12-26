import {
  sampleDay,
  sampleDayNumber,
  type HealthReading,
} from "@newfront/domain";

/** A night is reported on its waking date, once the person is up. */
export function sampleHealth(
  from: string,
  through: string,
  minute: number,
): HealthReading[] {
  const last = sampleDayNumber(through);
  const today = sampleDay(last, minute);
  const readings = minute >= today.wake ? [today.health] : [];
  for (let day = last - 1; day >= sampleDayNumber(from); day--)
    readings.push(sampleDay(day).health);
  return readings;
}
