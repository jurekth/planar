/** What the development account holds. Dates are relative to `today`. */
import {
  defaultTheme,
  moveDay,
  place,
  sampleDate,
  sampleDay,
  sampleDayNumber,
  serve,
  suggestions,
  weekdayOf,
  type Activity,
  type Birthday,
  type DishContent,
  type EventContent,
  type GoalContent,
  type NutritionGoals,
  type PersonContent,
  type ServedFood,
  type ProjectContent,
  type ProjectPlace,
  type TodoContent,
  type TodoRepeat,
} from "@newfront/domain";

export const sampleTheme = defaultTheme;
export const sampleNutritionGoals: NutritionGoals = {
  energy: 2300,
  protein: 130,
  carbs: 265,
  fat: 80,
};
/** Only what no other screen records: not sleep, steps or workouts. */
const trackedActivities = suggestions.filter(({ id }) =>
  ["reading", "Learning", "meditation", "mood", "energy"].includes(id),
);
/** Given up some weeks ago, which leaves its history. */
const piano: Activity = {
  id: "00000000-0000-4000-9000-500000000000",
  name: "Piano",
  icon: "music",
  color: "orange",
  kind: "time",
  full: 45,
  unit: null,
  archived: true,
};
export const sampleActivities = [...trackedActivities, piano];
export const samplePianoDays = (today: string) =>
  Array.from({ length: 24 }, (_, i) => ({
    day: moveDay(today, -40 - i * 3),
    totals: { [piano.id]: 20 + (i % 4) * 10 },
  }));

/** Full days through yesterday, which leaves today free to record. */
const pastDays = (today: string, count: number) =>
  Array.from({ length: count }, (_, i) => sampleDayNumber(today) - 1 - i);

export const sampleActivityDays = (today: string) =>
  pastDays(today, 400)
    .map((day, daysAgo) => {
      const { entries } = sampleDay(day);
      // A course that started this month, for Insights to notice.
      if (entries.Learning && daysAgo < 30) entries.Learning += 45;
      return {
        day: sampleDate(day),
        totals: Object.fromEntries(
          trackedActivities.flatMap(({ id }) =>
            entries[id] === undefined ? [] : [[id, entries[id]]],
          ),
        ) as typeof entries,
      };
    })
    .filter(({ totals }) => Object.keys(totals).length);

export function sampleEvents(now: number): EventContent[] {
  const today = place(now).day;
  const soon = place(now + 10);
  const monday = moveDay(today, -weekdayOf(today));
  const event = (
    title: string,
    day: string,
    details: Partial<EventContent>,
  ): EventContent => ({
    title,
    day,
    minute: 0,
    length: 60,
    allDay: false,
    location: "",
    notes: "",
    color: "blue",
    repeat: null,
    ...details,
  });
  const every = (every: NonNullable<EventContent["repeat"]>["every"]) => ({
    repeat: { every, until: null, skipped: [] },
  });
  const allDay = (days: number) => ({
    allDay: true,
    minute: 0,
    length: days * 1440,
  });
  return [
    event("Stand-up", moveDay(monday, -28), {
      minute: 555,
      length: 15,
      color: "gray",
      ...every("weekday"),
    }),
    event("Climbing", moveDay(monday, -26), {
      minute: 1110,
      length: 120,
      location: "Boulder hall",
      color: "orange",
      ...every("week"),
    }),
    event("Language class", moveDay(monday, -13), {
      minute: 1080,
      length: 90,
      color: "purple",
      ...every("2 weeks"),
    }),
    event("Rent", moveDay(monday, -60).slice(0, 8) + "01", {
      ...allDay(1),
      color: "gray",
      ...every("month"),
    }),
    event("Lunch with Mara", today, {
      minute: 750,
      length: 75,
      location: "Corner café",
      color: "green",
    }),
    // Soon enough to be announced.
    event("Call with Leo", soon.day, { minute: soon.minute, length: 30 }),
    event("Dentist", moveDay(today, 2), {
      minute: 600,
      length: 45,
      notes: "Bring the insurance card.",
      color: "teal",
    }),
    event("Project review", moveDay(today, 1), {
      minute: 840,
      length: 90,
      location: "Room 2",
      notes: "Agree on the next milestone.",
    }),
    // Stands beside the review it overlaps.
    event("Pick up a parcel", moveDay(today, 1), {
      minute: 885,
      length: 30,
      color: "yellow",
    }),
    event("Weekend in the mountains", moveDay(monday, 12), {
      ...allDay(2),
      location: "Alps",
      color: "yellow",
    }),
    // Several days with times, and something that happens meanwhile.
    event("Visit to Grandma", moveDay(monday, 3), {
      minute: 1020,
      length: 2 * 1440 - 180,
      location: "Lakeside",
      color: "purple",
    }),
    event("Boat trip", moveDay(monday, 4), {
      minute: 660,
      length: 120,
      color: "teal",
    }),
    event("Concert", moveDay(today, -5), {
      minute: 1200,
      length: 180,
      color: "pink",
    }),
  ];
}

export function sampleProjects(today: string): ProjectContent[] {
  return [
    {
      title: "Repaint the kitchen",
      milestones: [
        { id: milestoneId(0), title: "Preparation", due: moveDay(today, 5) },
        { id: milestoneId(1), title: "Painting", due: moveDay(today, 19) },
        { id: milestoneId(2), title: "Finishing touches", due: null },
      ],
    },
    { title: "Learn to sail", milestones: [] },
  ];
}
const milestoneId = (index: number) =>
  `00000000-0000-4000-9000-6${String(index).padStart(11, "0")}`;

export function sampleTodos(
  today: string,
  projectIds: string[],
): TodoContent[] {
  const kitchen = (milestone: number | null): ProjectPlace => ({
    id: projectIds[0]!,
    milestone: milestone === null ? null : milestoneId(milestone),
  });
  const task = (
    title: string,
    due: number | null,
    {
      done,
      notes = "",
      parts = [],
      every,
      urgency = null,
      project = null,
    }: {
      done?: number;
      notes?: string;
      parts?: [string, boolean][];
      every?: TodoRepeat;
      urgency?: TodoContent["urgency"];
      project?: ProjectPlace | null;
    } = {},
  ): TodoContent => ({
    title,
    notes,
    due: due === null ? null : moveDay(today, due),
    urgency,
    project,
    done: done === undefined ? null : moveDay(today, done),
    subtodos: parts.map(([title, done]) => ({
      id: crypto.randomUUID(),
      title,
      done,
    })),
    repeat:
      every && due !== null
        ? { every, from: moveDay(today, due), next: null }
        : null,
  });
  /** A day of the week before this one, from Monday at 0, for the weekly review. */
  const lastWeek = (weekday: number) => weekday - 7 - weekdayOf(today);
  return [
    task("Return library books", -2, { urgency: "low" }),
    task("Water the plants", 0, { every: "week" }),
    task("Take out the recycling", -1, { every: "2 weeks" }),
    task("Book train tickets", 0, {
      notes: "Window seats if possible.",
      urgency: "high",
    }),
    task("Buy a birthday present", 2, {
      notes: "Mara likes ceramics.",
      urgency: "medium",
    }),
    task("Renew passport", 24, {
      urgency: "high",
      parts: [
        ["Take a new photo", true],
        ["Fill in the form", false],
        ["Book an appointment", false],
      ],
    }),
    task("Pay electricity bill", 29, { every: "month" }),
    task("Dental check-up", 40, {
      every: "6 months",
      parts: [
        ["Book an appointment", false],
        ["Bring the insurance card", false],
      ],
    }),
    task("Sort old photos", null),
    task("Try the new ramen place", null, { urgency: "low" }),
    task("Pay electricity bill", -1, { done: -1, urgency: "high" }),
    task("Clean the bike", null, {
      done: -4,
      parts: [
        ["Wash the frame", true],
        ["Oil the chain", true],
      ],
    }),
    task("Send the holiday photos", null, { done: lastWeek(1) }),
    task("Fix the kitchen tap", null, { done: lastWeek(3) }),
    task("Plan the mountain weekend", null, { done: lastWeek(5) }),
    task("Choose the colors", null, { done: -3, project: kitchen(0) }),
    task("Buy paint and brushes", 3, {
      urgency: "medium",
      project: kitchen(0),
    }),
    task("Paint the walls", 12, { project: kitchen(1) }),
    task("Paint the ceiling", 11, { project: kitchen(1) }),
    task("Ask Jonas for his ladder", null, { project: kitchen(null) }),
  ];
}

export function samplePeople(today: string): PersonContent[] {
  /** A birthday some days from now. The years are leap years, so any day exists. */
  const upcoming = (days: number, year: 1988 | 1992 | null): Birthday => {
    const [, month, day] = moveDay(today, days).split("-").map(Number);
    return { year, month: month!, day: day! };
  };
  const contact = (
    name: string,
    birthday: Birthday | null,
    phone = "",
    email = "",
    notes = "",
  ): PersonContent => ({ name, birthday, phone, email, notes });
  return [
    contact(
      "Mara Lindqvist",
      upcoming(3, 1992),
      "+1 555 010 0142",
      "mara@example.com",
      "Met at climbing. Likes ceramics.",
    ),
    contact("Tomás Rivera", upcoming(16, null), "+1 555 010 0187"),
    contact(
      "Aiko Tanaka",
      upcoming(120, 1988),
      "",
      "aiko@example.com",
      "Moved to Osaka.",
    ),
    contact("Leo Brandt", { year: null, month: 2, day: 29 }),
    contact("Jonas Weber", upcoming(0, 1988), "+1 555 010 0121"),
    contact("Priya Nair", null, "+1 555 010 0113", "priya@example.com"),
    contact("Samuel Okafor", upcoming(-20, 1988), "+1 555 010 0168"),
    contact("Nina Novak", null, "", "", "Neighbor, second floor."),
  ];
}

/** Every way to repeat a goal, one with a date and one that was reached. */
export function sampleGoals(today: string): GoalContent[] {
  return [
    {
      measure: { kind: "health", of: "steps" },
      target: 8000,
      span: { every: "day" },
    },
    {
      measure: { kind: "habit", id: "reading" },
      target: 180,
      span: { every: "week" },
    },
    {
      measure: { kind: "habit", id: "meditation" },
      target: 4,
      span: { every: "week" },
    },
    {
      measure: { kind: "workout", sport: "running", of: "distance" },
      target: 60,
      span: { every: "month" },
    },
    {
      measure: { kind: "workout", sport: null, of: "sessions" },
      target: 120,
      span: { every: "year" },
    },
    {
      measure: { kind: "habit", id: "Learning" },
      target: 3600,
      span: { from: moveDay(today, -60), due: moveDay(today, 45) },
    },
    {
      measure: { kind: "workout", sport: "swimming", of: "distance" },
      target: 5,
      span: { from: moveDay(today, -100), due: null },
    },
    // Missed.
    {
      measure: { kind: "habit", id: "reading" },
      target: 1800,
      span: { from: moveDay(today, -75), due: moveDay(today, -5) },
    },
    // Counts an archived habit.
    {
      measure: { kind: "habit", id: piano.id },
      target: 3,
      span: { every: "week" },
    },
  ];
}

/** Per 100 g: energy, protein, carbs, fat and fiber. */
type Figures = [number, number, number, number, number];
const ingredient = (
  name: string,
  grams: number,
  [energy, protein, carbs, fat, fiber]: Figures,
): ServedFood =>
  serve(
    {
      name,
      food: null,
      brand: null,
      unit: "g",
      servings: [],
      nutrients: { energy, protein, carbs, fat, fiber },
    },
    { serving: null, quantity: grams },
  );
export const sampleDishes: DishContent[] = [
  {
    kind: "meal",
    name: "Usual breakfast",
    foods: [
      ingredient("Rolled oats", 60, [379, 13.2, 67.7, 6.5, 10.1]),
      ingredient("Whole milk", 200, [61, 3.2, 4.8, 3.3, 0]),
      ingredient("Banana", 120, [89, 1.1, 22.8, 0.3, 2.6]),
    ],
  },
  {
    kind: "recipe",
    name: "Bean chili",
    servings: 4,
    foods: [
      ingredient("Kidney beans, cooked", 480, [127, 8.7, 22.8, 0.5, 6.4]),
      ingredient("Tomatoes, canned", 800, [21, 1, 4.1, 0.3, 1]),
      ingredient("Onion", 150, [40, 1.1, 9.3, 0.1, 1.7]),
      ingredient("Olive oil", 25, [884, 0, 0, 100, 0]),
    ],
  },
];
