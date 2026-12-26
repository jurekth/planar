import {
  commonTests,
  type BodyContent,
  sampleDay,
  sampleDayNumber,
  sampleDate,
  sampleRandom,
  type MealContent,
  type NutrientId,
  type RecordContent,
  type WorkoutContent,
} from "@newfront/domain";

const columns: NutrientId[] = [
  "energy",
  "protein",
  "carbs",
  "fat",
  "fiber",
  "sugar",
  "saturated",
  "cholesterol",
  "sodium",
  "potassium",
  "calcium",
  "iron",
  "magnesium",
  "zinc",
  "vitaminA",
  "vitaminC",
  "vitaminD",
  "vitaminE",
  "vitaminB12",
  "folate",
  "addedSugar",
  "water",
  "caffeine",
  "monounsaturated",
  "polyunsaturated",
  "omega3",
  "omega6",
  "trans",
  "phosphorus",
  "copper",
  "manganese",
  "selenium",
  "iodine",
  "chromium",
  "molybdenum",
  "vitaminK",
  "thiamin",
  "riboflavin",
  "niacin",
  "pantothenicAcid",
  "vitaminB6",
  "biotin",
  "choline",
];
/** A typical share of each essential amino acid in mixed protein. */
const aminoAcids = {
  histidine: 0.025,
  isoleucine: 0.046,
  leucine: 0.08,
  lysine: 0.07,
  methionine: 0.023,
  phenylalanine: 0.044,
  threonine: 0.041,
  tryptophan: 0.012,
  valine: 0.052,
} satisfies Partial<Record<NutrientId, number>>;
const dish = (
  slot: MealContent["slot"],
  name: string,
  ...amounts: number[]
): MealContent => {
  const nutrients: MealContent["nutrients"] = Object.fromEntries(
    columns.map((id, i) => [id, amounts[i]!]),
  );
  for (const [id, share] of Object.entries(aminoAcids))
    nutrients[id as NutrientId] =
      Math.round(nutrients.protein! * share * 100) / 100;
  // Table salt holds about 1.5 times as much chloride as sodium.
  nutrients.chloride = Math.round(nutrients.sodium! * 1.5);
  nutrients.alcohol = 0;
  return { kind: "meal", slot, name, nutrients };
};
/** Plausible portions, not measured food data. */
// prettier-ignore
const menu = [
  [
    dish("Breakfast", "Oatmeal with blueberries", 380, 13, 62, 9, 9, 18, 2.5, 8, 140, 480, 260, 3.6, 120, 2.8, 90, 9, 1.8, 1.4, 0.7, 45,
      4, 310, 0, 3, 2.8, 0.2, 2.6, 0, 390, 0.4, 3.1, 24, 28, 5, 42, 16, 0.4, 0.4, 1.8, 1.4, 0.2, 9, 48),
    dish("Breakfast", "Eggs on whole-grain toast", 430, 24, 34, 21, 6, 5, 6, 372, 560, 390, 150, 4.1, 72, 2.9, 260, 4, 2.6, 2.7, 1.3, 95,
      2, 190, 0, 8, 4.2, 0.3, 3.7, 0.1, 410, 0.3, 1.6, 52, 62, 8, 26, 9, 0.4, 0.8, 4.6, 2.4, 0.4, 24, 310),
    dish("Breakfast", "Greek yogurt with granola", 360, 22, 42, 11, 5, 20, 3.5, 14, 115, 420, 270, 1.8, 74, 2.1, 40, 6, 0.3, 2.2, 1.4, 38,
      9, 220, 0, 3.6, 3, 0.2, 2.6, 0.1, 380, 0.2, 1.2, 26, 74, 4, 22, 5, 0.2, 0.6, 1.2, 1.3, 0.2, 7, 42),
  ],
  [
    dish("Lunch", "Chicken grain bowl", 610, 42, 66, 19, 10, 8, 3.5, 98, 720, 980, 110, 4.4, 138, 3.6, 310, 38, 0.2, 3.4, 0.4, 150,
      1, 380, 0, 9, 4.6, 0.3, 4.2, 0, 480, 0.5, 1.7, 46, 14, 9, 28, 88, 0.3, 0.4, 15.2, 2.6, 1.1, 8, 142),
    dish("Lunch", "Lentil soup with bread", 520, 26, 82, 10, 18, 9, 1.8, 2, 880, 1020, 120, 8.1, 122, 3.4, 420, 16, 0, 2.1, 0.1, 380,
      2, 460, 0, 4.8, 2.4, 0.4, 2, 0, 420, 0.7, 1.8, 18, 12, 11, 88, 24, 0.6, 0.3, 5.4, 1.6, 0.6, 10, 86),
    dish("Lunch", "Tuna salad sandwich", 540, 34, 48, 22, 6, 7, 3.8, 48, 910, 560, 130, 3.4, 78, 1.8, 120, 11, 4.2, 3.1, 2.6, 88,
      3, 230, 0, 6.8, 9.4, 1.1, 8, 0, 360, 0.2, 1.1, 82, 24, 6, 16, 46, 0.4, 0.3, 15.8, 0.9, 0.7, 5, 78),
  ],
  [
    dish("Dinner", "Salmon, potatoes and broccoli", 680, 44, 52, 32, 9, 6, 6, 108, 480, 1680, 120, 3.5, 132, 2.2, 130, 118, 16, 6.2, 5.1, 175,
      0, 420, 0, 11.6, 9.8, 3.6, 5.4, 0, 620, 0.5, 0.7, 68, 34, 12, 12, 142, 0.7, 0.5, 18.4, 4.2, 1.9, 13, 210),
    dish("Dinner", "Vegetable curry with rice", 640, 17, 98, 20, 13, 14, 9, 0, 760, 990, 140, 5.6, 134, 2.7, 640, 62, 0, 4.1, 0, 165,
      3, 440, 0, 5.2, 3.6, 0.3, 3.2, 0, 340, 0.6, 1.9, 16, 9, 8, 36, 74, 0.5, 0.3, 5.6, 1.9, 0.8, 8, 72),
    dish("Dinner", "Beef stir-fry with noodles", 720, 41, 74, 28, 7, 12, 8, 92, 1080, 870, 90, 5.8, 98, 7.4, 380, 74, 0.2, 3.6, 2.5, 120,
      5, 360, 0, 11.4, 5.8, 0.4, 5.3, 0.6, 440, 0.4, 0.9, 54, 11, 10, 18, 62, 0.5, 0.5, 11.6, 1.8, 0.9, 6, 134),
  ],
  [
    dish("Snack", "Apple and almonds", 260, 7, 31, 14, 8, 20, 1.1, 0, 2, 420, 86, 1.2, 84, 0.9, 5, 8, 0, 7.3, 0, 18,
      0, 160, 0, 8.6, 3.4, 0, 3.4, 0, 154, 0.3, 0.7, 1, 1, 3, 9, 4, 0.1, 0.4, 1.2, 0.3, 0.1, 16, 21),
    dish("Snack", "Banana with peanut butter", 290, 8, 34, 16, 5, 17, 3.2, 0, 140, 610, 22, 0.9, 86, 1, 4, 10, 0, 3, 0, 50,
      2, 95, 0, 8.2, 4, 0, 4, 0, 136, 0.2, 0.9, 3, 3, 4, 14, 1, 0.1, 0.1, 5, 0.7, 0.6, 8, 32),
    dish("Snack", "Cheese and crackers", 280, 11, 22, 17, 2, 2, 8, 42, 460, 110, 240, 1.4, 24, 1.5, 120, 0, 0.3, 0.6, 0.5, 40,
      1, 18, 0, 4.6, 1.4, 0.1, 1.3, 0.4, 210, 0.1, 0.2, 12, 16, 2, 7, 4, 0.1, 0.2, 1, 0.3, 0.1, 2, 14),
  ],
];
/** Example panels. Pick a consistent set of related results per visit. */
const results: Record<string, number[]> = {
  "Systolic pressure": [128, 126, 122, 119, 117],
  "Diastolic pressure": [83, 82, 79, 78, 76],
  "Oxygen saturation": [97, 98, 97, 98, 98],
  Hemoglobin: [13.9, 14.1, 14.4, 14.3, 14.6],
  Hematocrit: [41, 42, 43, 42, 43],
  "White blood cells": [6.2, 5.8, 7.4, 6.1, 5.9],
  Platelets: [242, 255, 248, 261, 250],
  "Total cholesterol": [218, 211, 204, 196, 189],
  "LDL cholesterol": [138, 131, 122, 114, 108],
  "HDL cholesterol": [46, 48, 51, 54, 57],
  Triglycerides: [168, 154, 141, 126, 118],
  "Fasting glucose": [101, 98, 95, 93, 91],
  HbA1c: [5.7, 5.6, 5.5, 5.4, 5.3],
  TSH: [2.1, 2.4, 1.9, 2.2, 2],
  "C-reactive protein": [2.8, 2.1, 1.6, 1.2, 0.9],
  Creatinine: [0.92, 0.95, 0.9, 0.94, 0.93],
  ALT: [34, 31, 28, 26, 24],
  AST: [27, 26, 24, 23, 22],
  "Vitamin D": [18, 22, 31, 27, 24],
  "Vitamin B12": [388, 402, 431, 420, 446],
  Ferritin: [64, 71, 82, 79, 88],
  Albumin: [4.2, 4.3, 4.4, 4.5, 4.6],
  "Alkaline phosphatase": [78, 74, 69, 66, 62],
  Lymphocytes: [27, 28, 30, 31, 33],
  "Mean cell volume": [91, 90, 90, 89, 88],
  "Red cell width": [13.4, 13.2, 13, 12.8, 12.6],
};

/** Weights at the middle of the slow rise and fall that `strengthOn` applies. */
const routines: [name: string, kilograms: number | null, reps: number][][] = [
  [
    ["Squat", 95, 5],
    ["Bench press", 72.5, 5],
    ["Barbell row", 65, 8],
    ["Push-up", null, 20],
  ],
  [
    ["Deadlift", 120, 5],
    ["Overhead press", 45, 6],
    ["Pull-up", null, 8],
    ["Biceps curl", 14, 12],
  ],
];
function strengthOn(number: number, rand: () => number) {
  const form = 1 + 0.12 * Math.sin((number - 20700) / 110);
  const heavy = rand() < 0.3;
  return routines[Math.floor(number / 2) % 2]!.map(([name, weight, usual]) => {
    const step = weight !== null && weight < 30 ? 1 : 2.5;
    const reps = weight !== null && heavy ? Math.max(3, usual - 2) : usual;
    return {
      name,
      sets: Array.from({ length: weight === null ? 3 : 4 }, (_, i) => ({
        weight:
          weight === null
            ? null
            : Math.round(
                (weight * form * (heavy ? 1.05 : 1) * (i ? 1 : 0.8)) / step,
              ) * step,
        reps: i > 1 ? Math.max(1, reps - Math.floor(rand() * 3)) : reps,
      })),
    };
  });
}
/** Half a year of the training that the readings of each day include. */
function sampleWorkouts(last: number, minute: number) {
  return Array.from({ length: 182 }, (_, i) => last - i).flatMap((number) => {
    const { workout, entries } = sampleDay(
      number,
      number === last ? minute : 1440,
    );
    const rand = sampleRandom(number + 600000);
    const blank = { kind: "workout", effort: null, notes: "" } as const;
    const session: WorkoutContent | null = workout
      ? {
          ...blank,
          ...workout,
          name:
            workout.sport === "strength"
              ? ["Full body A", "Full body B"][Math.floor(number / 2) % 2]!
              : workout.sport === "climbing"
                ? "Bouldering"
                : workout.distance! >= 8
                  ? "Long run"
                  : "Running",
          effort:
            rand() < 0.85 ? Math.min(5, 2 + Math.floor(rand() * 3.4)) : null,
          exercises:
            workout.sport === "strength" ? strengthOn(number, rand) : [],
          notes: workout.distance! >= 8 ? "Along the river and back." : "",
        }
      : // Light sessions fill some of the days without training.
        number !== last && entries.gym === undefined && rand() < 0.16
        ? rand() < 0.6
          ? {
              ...blank,
              sport: "yoga",
              name: "Yoga",
              start: null,
              minutes: 25 + 5 * Math.floor(rand() * 5),
              distance: null,
              effort: 1,
              exercises: [],
            }
          : {
              ...blank,
              sport: "swimming",
              name: "Swimming",
              start: null,
              minutes: 24 + Math.floor(rand() * 12),
              distance: (10 + Math.floor(rand() * 7)) / 10,
              effort: 3,
              exercises: [],
            }
        : null;
    const day = sampleDate(number);
    return session ? [{ id: sampleId(3, day, 0), day, content: session }] : [];
  });
}

/** Stable IDs let a later sync recognise records it has already imported. */
function sampleId(kind: number, day: string, index: number) {
  const tail = kind + day.replaceAll("-", "") + String(index).padStart(3, "0");
  return `00000000-0000-4000-8000-${tail}`;
}
function portion(meal: MealContent, factor: number): MealContent {
  const nutrients = Object.fromEntries(
    Object.entries(meal.nutrients).map(([id, value]) => [
      id,
      id === "energy"
        ? Math.round(value * factor)
        : Math.round(value * factor * 100) / 100,
    ]),
  );
  return { ...meal, nutrients };
}

/** A year of weighing in on Sundays, and measuring the rest once a month. */
function sampleBody(last: number) {
  return Array.from({ length: 365 }, (_, i) => last - i).flatMap((number) => {
    const day = sampleDate(number);
    const date = new Date(day + "T12:00:00Z");
    if (date.getUTCDay() !== 0) return [];
    const rand = sampleRandom(number + 500000);
    // Rises and falls by a few kilos over a year and a half.
    const phase = Math.sin((number / 540) * 2 * Math.PI);
    const near = (value: number, spread: number) =>
      Math.round((value + (rand() - 0.5) * spread) * 10) / 10;
    const monthly = date.getUTCDate() <= 7;
    const content: BodyContent = {
      kind: "body",
      weight: near(76.4 + 2.2 * phase, 0.9),
      bodyFat: monthly ? near(18.5 + 1.8 * phase, 0.6) : null,
      waist: monthly ? near(84 + 2.5 * phase, 1) : null,
    };
    return [{ id: sampleId(4, day, 0), day, content }];
  });
}

/** Stable calendar dates keep overlapping imports identical, including their IDs. */
export function sampleRecords(through: string, minute = 1440) {
  const last = sampleDayNumber(through);
  const records: { id: string; day: string; content: RecordContent }[] = [];
  for (let i = 0; i < 21; i++) {
    const number = last - i;
    const day = sampleDate(number);
    const until = i ? 1440 : minute;
    const { wake, workout } = sampleDay(number);
    const rand = sampleRandom(number + 300000);
    const times = [wake + 35, 755, 1130, 955];
    menu.forEach((dishes, slot) => {
      const time = times[slot]! + Math.round(rand() * 65);
      const logged = rand() < [0.93, 0.96, 0.98, workout ? 0.88 : 0.52][slot]!;
      const meal = dishes[Math.floor(rand() * dishes.length)]!;
      const size = (workout ? 0.98 : 0.85) + rand() * 0.36;
      if (time <= until && logged)
        records.push({
          id: sampleId(1, day, slot),
          day,
          content: portion(meal, Math.round(size * 20) / 20),
        });
    });
  }

  const end = new Date(through + "T12:00:00Z");
  let quarter = end.getUTCFullYear() * 4 + Math.floor(end.getUTCMonth() / 3);
  for (let count = 0; count < 5; quarter--) {
    const rand = sampleRandom(quarter + 400000);
    const visit = new Date(0);
    visit.setUTCFullYear(
      Math.floor(quarter / 4),
      (quarter % 4) * 3,
      25 + Math.floor(rand() * 42),
    );
    if (visit.getUTCDay() === 0) visit.setUTCDate(visit.getUTCDate() + 1);
    if (visit.getUTCDay() === 6) visit.setUTCDate(visit.getUTCDate() - 1);
    const day = visit.toISOString().slice(0, 10);
    if (day > through || (day === through && minute < 960)) continue;
    count++;
    const panel = Math.floor(rand() * 5);
    commonTests.forEach((test, index) => {
      const values = results[test.name];
      if (!values) return;
      const related =
        test.group === "Lipids" ||
        test.group === "Vitals" ||
        test.group === "Metabolic";
      const typical =
        values[related ? panel : Math.floor(rand() * values.length)]!;
      const decimals =
        test.name === "Creatinine"
          ? 2
          : values.some((v) => !Number.isInteger(v))
            ? 1
            : 0;
      const value = Number(
        (
          typical +
          (rand() - 0.5) * (Math.max(...values) - Math.min(...values)) * 0.2
        ).toFixed(decimals),
      );
      records.push({
        id: sampleId(2, day, index),
        day,
        content: { kind: "clinical", ...test, value },
      });
    });
  }
  return [...records, ...sampleBody(last), ...sampleWorkouts(last, minute)];
}
