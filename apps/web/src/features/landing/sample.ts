import {
  dayMinutes,
  dayNumber,
  estimateWearableAges,
  isNight,
  moveDay,
  moveMonths,
  sampleDay,
  scoreReadings,
  sports,
  suggestions,
  weekdayOf,
  weekStart,
  type CalendarEvent,
  type HealthReading,
  type NutritionGoals,
  type Todo,
} from "@newfront/domain";
import { daysThrough } from "@newfront/data/days";
import { latestScores } from "@newfront/data/vitals";
import type { Workout } from "@newfront/data/workouts";
import { habitDays } from "@newfront/data/dashboard";

/**
 * A Monday whose week, and the year before it, look like an ordinary good one.
 * Today always falls in that week, so the page reads well on any date and
 * weekends stay weekends.
 */
const sampleMonday = 21711;

const dayAgo = (today: string, day: string) => {
  const seed =
    sampleMonday + weekdayOf(today) - (dayNumber(today) - dayNumber(day));
  return { seed, ...sampleDay(seed) };
};
const sampleHabits = suggestions.filter(({ id }) =>
  ["meditation", "gym", "reading", "Learning", "mood", "energy"].includes(id),
);
const habitIds = new Set<string>(sampleHabits.map(({ id }) => id));
/** Entries for each day through today, oldest first. */
function habitRows(today: string, count: number) {
  return daysThrough(today, count).map((day) => ({
    day,
    totals: Object.fromEntries(
      Object.entries(dayAgo(today, day).entries).filter(([id]) =>
        habitIds.has(id),
      ),
    ),
  }));
}
/**
 * Long enough for a usual bedtime and a biological age over time.
 * Google Health has no recovery, strain or stress, so the page can't promise them.
 */
const sampleReadings = (today: string) =>
  scoreReadings(
    daysThrough(today, 104).map((day): HealthReading => ({
      ...dayAgo(today, day).health,
      day,
      recovery: null,
      strain: null,
      stress: null,
    })),
  );

/** Last night, in minutes from midnight. */
export function sampleNight(today: string) {
  const night = sampleReadings(today).findLast(isNight)!;
  return {
    asleep: night.sleepMinutes,
    from: night.bedtimeMinutes,
    length: night.sleepMinutes + (night.awakeMinutes ?? 0),
  };
}

/**
 * What was done today, in minutes, the same on every weekday. Pages name these
 * amounts in words, and the climbing is also in the calendar.
 */
export const doneToday = {
  training: 70,
  reading: 35,
  learning: 50,
  meditation: 1,
};

/** The 52 weeks through today, oldest day first. */
export const sampleYear = (today: string) =>
  daysThrough(today, 364).map((day) => {
    const { entries, health, wake, workout } = dayAgo(today, day);
    return {
      day,
      asleep: health.sleepMinutes!,
      /** Minutes from midnight, which it may lie before. */
      bedtime: wake - health.sleepMinutes! - health.awakeMinutes!,
      wake,
      steps: health.steps!,
      heartRate: health.restingHeartRate!,
      training: workout ? workout.minutes : 0,
      reading: entries.reading ?? 0,
      learning: entries.Learning ?? 0,
      meditation: entries.meditation ?? 0,
      mood: entries.mood ?? 3,
      ...(day === today && doneToday),
    };
  });
export type SampleDay = ReturnType<typeof sampleYear>[number];

const event = (
  day: string,
  title: string,
  hour: number,
  length: number,
  color: CalendarEvent["content"]["color"],
): CalendarEvent => ({
  id: title,
  version: title,
  content: {
    day,
    minute: hour * 60,
    length,
    allDay: false,
    title,
    location: "",
    notes: "",
    color,
    repeat: null,
  },
});
const todo = (
  title: string,
  due: string,
  urgency: Todo["content"]["urgency"] = null,
): Todo => ({
  id: title,
  version: title,
  content: {
    title,
    notes: "",
    due,
    urgency,
    project: null,
    done: null,
    subtodos: [],
    repeat: null,
  },
});
const goals: NutritionGoals = {
  energy: 2200,
  protein: 110,
  carbs: 260,
  fat: 80,
};

/** What the dashboard shows, on a morning with the day still ahead. */
export function sampleDashboard(today: string) {
  const readings = sampleReadings(today);
  const [tomorrow, later] = [moveDay(today, 1), moveDay(today, 3)];
  const { estimates } = estimateWearableAges(
    readings,
    [],
    moveMonths(today, -34 * 12),
  );
  return {
    now: dayNumber(today) * dayMinutes + 8 * 60,
    scores: latestScores(readings),
    night: readings.findLast(isNight)!,
    ages: estimates,
    events: [
      event(today, "Stand-up", 9.25, 15, "blue"),
      event(today, "Lunch with Mara", 12.5, 75, "green"),
      event(today, "Climbing", 18.5, 70, "orange"),
      event(tomorrow, "Dentist", 16, 45, "teal"),
    ],
    todos: [
      todo("Book train tickets", today, "high"),
      todo("Water the plants", today),
      todo("Return library books", tomorrow),
      todo("Birthday present for Ana", later, "medium"),
    ],
    habits: sampleHabits,
    rows: habitRows(today, habitDays),
    eaten: { energy: 1340, protein: 62, carbs: 168, fat: 46 },
    goals,
  };
}

/** Habits over the 52 weeks through today, oldest day first. */
export const sampleHabitYear = (today: string) => ({
  habits: sampleHabits,
  rows: habitRows(today, 364),
});

/** Todos checked off, by how many days after last week's Monday. */
const doneLastWeek = [
  ["Pay electricity bill", 0],
  ["Call the landlord", 1],
  ["Order running shoes", 1],
  ["Send the invoice", 3],
  ["Fix the bike light", 5],
] as const;
/** Everything Insights and the weekly review read, as the app would have it. */
export function sampleSources(today: string) {
  const lastMonday = moveDay(weekStart(today), -7);
  const { habits, rows } = sampleHabitYear(today);
  return {
    readings: sampleReadings(today),
    records: daysThrough(today, 104).flatMap((day): Workout[] => {
      const { workout } = dayAgo(today, day);
      return workout
        ? [
            {
              id: day,
              day,
              version: day,
              source: null,
              content: {
                kind: "workout",
                sport: workout.sport,
                name: sports[workout.sport].label,
                start: workout.start,
                minutes: workout.minutes,
                distance: workout.distance,
                effort: null,
                exercises: [],
                notes: "",
              },
            },
          ]
        : [];
    }),
    activities: habits,
    rows,
    todos: doneLastWeek.map(([title, after]): Todo => {
      const day = moveDay(lastMonday, after);
      const { content, ...rest } = todo(title, day);
      return { ...rest, content: { ...content, done: day } };
    }),
  };
}

const food = (
  name: string,
  grams: number,
  [energy, protein, carbs, fat]: [number, number, number, number],
) => {
  const portion = (per100: number) => (per100 * grams) / 100;
  return {
    name,
    nutrients: {
      energy: Math.round(portion(energy)),
      protein: portion(protein),
      carbs: portion(carbs),
      fat: portion(fat),
    },
  };
};
/** Foods with the figures that the app's own catalog has for 100 g of them. */
export const sampleFoods = [
  food("Grilled salmon", 140, [259, 25.9, 0, 16.5]),
  food("White rice", 118, [129, 2.67, 28, 0.28]),
  food("Boiled egg", 50, [143, 12.4, 0.96, 9.96]),
  food("Banana", 126, [89, 1.09, 22.8, 0.33]),
  food("Almonds", 28, [579, 21.2, 21.6, 49.9]),
  food("Latte", 360, [43, 2.81, 4.35, 1.61]),
];
