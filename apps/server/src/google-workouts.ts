import { createHash } from "node:crypto";
import {
  maxDistance,
  minutesPerDay,
  roundAmount,
  sports,
  workoutContent,
  type Sport,
  type WorkoutContent,
} from "@newfront/domain";

/**
 * Google's exercise types by the sport they count as. The first is the sport in
 * its plain form; the others keep Google's name for them. Types that aren't
 * listed, including ones Google adds later, are imported as other sports.
 * https://developers.google.com/health/reference/rest/v4/users.dataTypes.dataPoints#Exercise.ExerciseType
 */
const typesOf: Record<Exclude<Sport, "other">, string> = {
  running:
    "RUNNING INCLINE_RUN SKYRUNNING STROLLER_RUN TRACK_RUN TRAIL_RUN TREADMILL ULTRA_RUNNING",
  walking:
    "WALKING DOG_WALKING INCLINE_WALK NORDIC_WALKING POWER_WALKING RACE_WALKING STROLLER_WALK TREADMILL_WALK WALK_WITH_WEIGHTS",
  hiking: "HIKING BACKPACKING MOUNTAINEERING RUCKING SNOWSHOEING",
  cycling:
    "BIKING BIKEPACKING BMX CYCLOCROSS ELECTRIC_BIKE GRAVEL_BIKING HAND_CYCLING MOUNTAIN_BIKE OUTDOOR_BIKE SOULCYCLE SPINNING STATIONARY_BIKE TRACK_CYCLING",
  swimming: "SWIMMING SWIMMING_OPEN_WATER SWIMMING_POOL",
  rowing: "ROWING ROWING_MACHINE ROW_HOUSE",
  skiing:
    "SKIING BACKCOUNTRY_SKIING CROSS_COUNTRY_SKI DOWNHILL_SKI ROLLER_SKIING SNOWBOARDING SPLITBOARDING",
  strength:
    "STRENGTH_TRAINING BODY_WEIGHT CALISTHENICS CORE_TRAINING FREE_WEIGHTS FUNCTIONAL_STRENGTH_TRAINING OLYMPIC_WEIGHTLIFTING POWERLIFTING RESISTANCE_BANDS SANDBAG_TRAINING TRX WEIGHTLIFTING WEIGHTS WEIGHT_MACHINES",
  intervals:
    "INTERVAL_WORKOUT BARRYS BOOTCAMP CIRCUIT_TRAINING CROSSFIT F45_TRAINING HIIT HYROX ORANGETHEORY TABATA_WORKOUT",
  climbing:
    "CLIMBING BOULDERING DEEP_WATER_SOLOING DRY_TOOLING ICE_CLIMBING INDOOR_CLIMBING ROCK_CLIMBING VIA_FERRATA",
  yoga: "YOGA COREPOWER_YOGA MAT_PILATES PILATES PILATES_REFORMER STRETCHING Y7_STUDIO YOGA_ACRO YOGA_AERIAL YOGA_ASHTANGA YOGA_BIKRAM YOGA_HATHA YOGA_KUNDALINI YOGA_POWER YOGA_RESTORATIVE YOGA_VINYASA YOGA_YIN",
  football: "SOCCER BLIND_FOOTBALL FUTSAL",
  basketball: "BASKETBALL WHEELCHAIR_BASKETBALL",
  tennis: "TENNIS PADEL PLATFORM_TENNIS WHEELCHAIR_TENNIS",
  dance:
    "DANCING AFROBEATS BACHATA BALLET BALLROOM_DANCE BELLY_DANCE BHANGRA BOLLYWOOD_DANCE BREAKDANCING CLOGGING CONTEMPORARY_DANCE COUNTRY_TWO_STEP DANCEHALL_DANCE DANCE_CARDIO FLAMENCO HEELS_DANCE HIP_HOP HOUSE_DANCE JAZZ_DANCE KIZOMBA KRUMPING LATIN_BALLROOM LINE_DANCING LYRICAL_DANCE MERENGUE MODERN_DANCE MUSICAL_THEATRE_DANCE POPPING_AND_LOCKING SALSA SHUFFLE_DANCE SWING_DANCE TANGO TAP_DANCE VOGUING ZUMBA",
};
const sportOf = new Map(
  Object.entries(typesOf).flatMap(([sport, types]) =>
    types
      .split(" ")
      .map((type, i) => [type, { sport: sport as Sport, plain: !i }] as const),
  ),
);
/** Google records these as exercise too, but nobody would call them a workout. */
const notWorkouts = new Set(
  "CARPENTRY CHILDCARE CLEANING COLD_PLUNGE CONTRAST_THERAPY COOKING DRIVING ESPORTS GROCERY_SHOPPING HOUSEHOLD_CHORES LAUNDRY MEDITATE MOTORCYCLE MUSICAL_PERFORMANCE PAINTING SAUNA SHOWERING STEAM_ROOM TRAIN_TRAVEL".split(
    " ",
  ),
);

export type GoogleExercise = {
  interval: {
    startTime: string;
    /** Milliseconds. */
    startUtcOffset: number;
    endTime: string;
  };
  exerciseType: string;
  displayName: string;
  /** Milliseconds, without pauses. */
  activeDuration?: number;
  notes?: string;
  metricsSummary?: { distanceMillimeters?: number };
};
export type ImportedWorkout = {
  id: string;
  day: string;
  content: WorkoutContent;
};

/** The same session gets the same ID at every sync, so an edited one is recognized. */
function workoutId({ interval, exerciseType }: GoogleExercise) {
  const hash = createHash("sha256")
    .update(`google ${Date.parse(interval.startTime)} ${exerciseType}`)
    .digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-8${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

/** An exercise as a workout on the day it began, or null for what isn't one. */
export function workoutOf(exercise: GoogleExercise): ImportedWorkout | null {
  const { interval, exerciseType, displayName, activeDuration } = exercise;
  if (notWorkouts.has(exerciseType)) return null;
  const start = Date.parse(interval.startTime);
  const minutes = Math.round(
    (activeDuration ?? Date.parse(interval.endTime) - start) / 60_000,
  );
  if (minutes < 1 || minutes > minutesPerDay) return null;
  const { sport, plain } = sportOf.get(exerciseType) ?? {
    sport: "other",
    plain: false,
  };
  const began = new Date(start + interval.startUtcOffset);
  const kilometers = roundAmount(
    (exercise.metricsSummary?.distanceMillimeters ?? 0) / 1_000_000,
  );
  const { label, measures } = sports[sport];
  return {
    id: workoutId(exercise),
    day: began.toISOString().slice(0, 10),
    content: workoutContent.parse({
      kind: "workout",
      sport,
      name: (!plain && displayName.trim().slice(0, 60)) || label,
      start: began.getUTCHours() * 60 + began.getUTCMinutes(),
      minutes,
      distance:
        measures === "distance" && kilometers > 0 && kilometers <= maxDistance
          ? kilometers
          : null,
      effort: null,
      exercises: [],
      notes: exercise.notes?.trim().slice(0, 5000) ?? "",
    }),
  };
}
