import type { Auth } from "@newfront/auth";
import type { Db } from "@newfront/db";
import { account } from "@newfront/db/schema/auth";
import {
  healthReading,
  heartPart,
  heartPartMinutes,
  heartParts,
  sleepStage,
  type HealthReading,
  type HeartDay,
  type HeartPart,
} from "@newfront/domain";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { workoutOf } from "./google-workouts";
import { localTime } from "./local-time";

/**
 * Google Health API v4, reduced to daily readings, heart rate and workouts.
 * https://developers.google.com/health/reference/rest
 */
const api = "https://health.googleapis.com/v4/users/me/dataTypes/";
const timeout = 20_000;
const dayMs = 86_400_000;
const minuteMs = 60_000;
/** The longest range Google rolls heart rate up over in one request. */
const heartRangeDays = 14;

/** Why readings could not be fetched, as the user can act on it. */
export type GoogleHealthFailure =
  "reconnect" | "permission" | "no-health-account" | "source-unavailable";
export class GoogleHealthError extends Error {
  override name = "GoogleHealthError";
  constructor(readonly failure: GoogleHealthFailure) {
    super(`Google Health: ${failure}`);
  }
}

export const googleAccount = (userId: string) =>
  and(eq(account.userId, userId), eq(account.providerId, "google"));

const failure = z.object({
  error: z.object({
    details: z.array(z.object({ reason: z.string().optional() })).default([]),
  }),
});
// JSON carries 64-bit integers as strings.
const integer = z.coerce.number().int();
const civilDate = z
  .object({ year: z.int(), month: z.int(), day: z.int() })
  .transform(({ year, month, day }) => isoDay(Date.UTC(year, month - 1, day)));
const page = z.object({ nextPageToken: z.string().optional() });
const points = <T extends z.ZodType>(point: T) =>
  page.extend({ dataPoints: z.array(point).default([]) });
const rollups = <T extends z.ZodRawShape>(value: T) =>
  page.extend({
    rollupDataPoints: z
      .array(
        z.object({ civilStartTime: z.object({ date: civilDate }), ...value }),
      )
      .default([]),
  });

const stepDays = rollups({
  steps: z.object({ countSum: integer.optional() }).optional(),
});
const activeDays = rollups({
  activeMinutes: z
    .object({
      activeMinutesRollupByActivityLevel: z
        .array(
          z.object({
            activityLevel: z.string(),
            activeMinutesSum: integer.default(0),
          }),
        )
        .default([]),
    })
    .optional(),
});
const restingDays = points(
  z.object({
    dailyRestingHeartRate: z.object({
      date: civilDate,
      beatsPerMinute: integer,
    }),
  }),
);
const variabilityDays = points(
  z.object({
    dailyHeartRateVariability: z.object({
      date: civilDate,
      averageHeartRateVariabilityMilliseconds: z.number().optional(),
    }),
  }),
);
const heartWindows = page.extend({
  rollupDataPoints: z
    .array(
      z.object({
        startTime: z.iso.datetime(),
        // Left out where nothing was measured.
        heartRate: z
          .object({
            beatsPerMinuteMin: z.number(),
            beatsPerMinuteAvg: z.number(),
            beatsPerMinuteMax: z.number(),
          })
          .optional(),
      }),
    )
    .default([]),
});
/** Seconds like "5400s", read as milliseconds. */
const seconds = z
  .string()
  .regex(/^-?\d+(\.\d+)?s$/)
  .transform((text) => parseFloat(text) * 1000);
const sleepSessions = points(
  z.object({
    sleep: z.object({
      interval: z.object({
        startTime: z.iso.datetime(),
        startUtcOffset: seconds,
        endTime: z.iso.datetime(),
        endUtcOffset: seconds,
      }),
      type: z.string().optional(),
      stages: z
        .array(z.object({ startTime: z.iso.datetime(), type: z.string() }))
        .default([]),
      metadata: z
        .object({
          mainSleep: z.boolean().default(false),
          nap: z.boolean().default(false),
        })
        .optional(),
      summary: z
        .object({
          minutesAsleep: integer.default(0),
          stagesSummary: z
            .array(z.object({ type: z.string(), minutes: integer.default(0) }))
            .default([]),
        })
        .optional(),
    }),
  }),
);
const exercises = points(
  z.object({
    exercise: z.object({
      interval: z.object({
        startTime: z.iso.datetime(),
        startUtcOffset: seconds,
        endTime: z.iso.datetime(),
      }),
      exerciseType: z.string(),
      displayName: z.string().default(""),
      activeDuration: seconds.optional(),
      notes: z.string().optional(),
      metricsSummary: z
        .object({ distanceMillimeters: z.number().optional() })
        .optional(),
    }),
  }),
);
type Sleep = z.infer<typeof sleepSessions>["dataPoints"][number]["sleep"];

const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10);
export const shiftDay = (day: string, days: number) =>
  isoDay(Date.parse(day) + days * dayMs);
function civil(day: string) {
  const [year, month, date] = day.split("-").map(Number);
  return { date: { year, month, day: date } };
}

async function request<T>(
  token: string,
  path: string,
  schema: z.ZodType<T>,
  body?: object,
): Promise<T> {
  // Health data and tokens stay out of the log.
  const unavailable = (detail: object) => {
    console.error("Google Health request failed", {
      path: path.split("?")[0],
      ...detail,
    });
    return new GoogleHealthError("source-unavailable");
  };
  let response: Response;
  let json: unknown;
  try {
    response = await fetch(api + path, {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body && { "Content-Type": "application/json" }),
      },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
    });
    json = await response.json();
  } catch (error) {
    throw unavailable({ error: error instanceof Error && error.name });
  }
  if (response.ok) {
    const result = schema.safeParse(json);
    if (result.success) return result.data;
    throw unavailable({
      unexpected: result.error.issues.map((issue) => issue.path.join(".")),
    });
  }
  const reasons =
    failure
      .safeParse(json)
      .data?.error.details.flatMap((detail) => detail.reason ?? []) ?? [];
  if (response.status === 401) throw new GoogleHealthError("reconnect");
  if (reasons.includes("ACCOUNT_NOT_LINKED"))
    throw new GoogleHealthError("no-health-account");
  if (
    reasons.includes("MISSING_OAUTH_SCOPE") ||
    reasons.includes("ACCESS_TOKEN_SCOPE_INSUFFICIENT")
  )
    throw new GoogleHealthError("permission");
  throw unavailable({ status: response.status, reasons });
}

/** Reads every page. `load` fetches the page a token stands for. */
async function all<P extends z.infer<typeof page>, T>(
  load: (pageToken?: string) => Promise<P>,
  items: (page: P) => T[],
) {
  const result: T[] = [];
  let token: string | undefined;
  do {
    const loaded = await load(token);
    result.push(...items(loaded));
    token = loaded.nextPageToken;
  } while (token);
  return result;
}

/** The stages in order, or null if any part of the night is unknown. */
function stagesOf(stages: Sleep["stages"], start: number, inBed: number) {
  const ordered = stages
    .map(({ type, startTime }) => ({
      stage: sleepStage.safeParse(type.toLowerCase()).data,
      from: Math.round((Date.parse(startTime) - start) / minuteMs),
    }))
    .sort((a, b) => a.from - b.from);
  const night: NonNullable<HealthReading["stages"]> = [];
  for (const [i, { stage, from }] of ordered.entries()) {
    if (!stage) return null;
    // Stages are contiguous, so each one lasts until the next.
    const minutes =
      Math.min(inBed, ordered[i + 1]?.from ?? inBed) -
      (i ? Math.min(inBed, from) : 0);
    if (minutes > 0) night.push({ stage, minutes });
  }
  return night.length ? night : null;
}

/** The night's part of a reading. */
function nightOf({ interval, type, stages, summary }: Sleep) {
  const start = Date.parse(interval.startTime);
  const inBed = Math.round((Date.parse(interval.endTime) - start) / minuteMs);
  const local = new Date(start + interval.startUtcOffset);
  const asleep = Math.min(inBed, summary?.minutesAsleep ?? 0);
  const stage = (name: string) =>
    type === "STAGES" && asleep
      ? (summary?.stagesSummary ?? [])
          .filter((s) => s.type === name)
          .reduce((sum, s) => sum + s.minutes, 0)
      : null;
  return {
    bedtimeMinutes: local.getUTCHours() * 60 + local.getUTCMinutes(),
    // Sources that only know when a night began and ended say nothing of waking.
    sleepMinutes: asleep || inBed,
    awakeMinutes: asleep ? inBed - asleep : null,
    deepMinutes: stage("DEEP"),
    remMinutes: stage("REM"),
    stages: type === "STAGES" && asleep ? stagesOf(stages, start, inBed) : null,
  };
}

type HeartWindow = z.infer<typeof heartWindows>["rollupDataPoints"][number];
/** Sorts windows into the days and times that clocks in the time zone showed. */
function heartDays(
  windows: HeartWindow[],
  from: string,
  through: string,
  timeZone: string,
): HeartDay[] {
  const days = new Map<string, (HeartPart | null)[]>();
  for (const { startTime, heartRate } of windows) {
    const part = heartPart.safeParse(
      [
        heartRate?.beatsPerMinuteMin,
        heartRate?.beatsPerMinuteAvg,
        heartRate?.beatsPerMinuteMax,
      ].map((rate) => rate && Math.round(rate)),
    ).data;
    if (!part) continue;
    const { day, minute } = localTime(Date.parse(startTime), timeZone);
    if (day < from || day > through) continue;
    const parts =
      days.get(day) ?? Array<HeartPart | null>(heartParts).fill(null);
    days.set(day, parts);
    const at = Math.floor(minute / heartPartMinutes);
    // The hour that repeats when clocks go back holds both.
    const other = parts[at];
    parts[at] = other
      ? [
          Math.min(other[0], part[0]),
          Math.round((other[1] + part[1]) / 2),
          Math.max(other[2], part[2]),
        ]
      : part;
  }
  return [...days].map(([day, parts]) => ({ day, parts }));
}

type Rollups<V> = z.infer<typeof page> & { rollupDataPoints: V[] };
type Points<V> = z.infer<typeof page> & { dataPoints: V[] };

async function fetchImport(
  token: string,
  from: string,
  through: string,
  timeZone: string,
) {
  const end = shiftDay(through, 1);
  /** Daily totals. Google limits how many days one request covers. */
  async function totals<V>(
    type: string,
    schema: z.ZodType<Rollups<V>>,
    limit: number,
  ) {
    const ranges: object[] = [];
    for (let start = from; start < end; start = shiftDay(start, limit)) {
      const next = shiftDay(start, limit);
      ranges.push({ start: civil(start), end: civil(next < end ? next : end) });
    }
    const windows = await Promise.all(
      ranges.map((range) =>
        all(
          (pageToken) =>
            request(token, `${type}/dataPoints:dailyRollUp`, schema, {
              range,
              windowSizeDays: 1,
              pageToken,
            }),
          (loaded) => loaded.rollupDataPoints,
        ),
      ),
    );
    return windows.flat();
  }
  /** Heart rate in windows as long as the parts of a day. */
  async function heartRate() {
    // A day somewhere on Earth starts up to 14 hours before and ends 12 after UTC's.
    const first = Date.parse(from) - dayMs;
    const last = Math.min(Date.parse(end) + dayMs, Date.now());
    const ranges: object[] = [];
    for (let start = first; start < last; start += heartRangeDays * dayMs)
      ranges.push({
        startTime: new Date(start).toISOString(),
        endTime: new Date(
          Math.min(last, start + heartRangeDays * dayMs),
        ).toISOString(),
      });
    const windows = await Promise.all(
      ranges.map((range) =>
        all(
          (pageToken) =>
            request(token, "heart-rate/dataPoints:rollUp", heartWindows, {
              range,
              windowSize: `${heartPartMinutes * 60}s`,
              pageSize: 10_000,
              pageToken,
            }),
          (loaded) => loaded.rollupDataPoints,
        ),
      ),
    );
    return windows.flat();
  }
  /** Separate records, with overlapping sources merged by Google. */
  function records<V>(
    type: string,
    field: string,
    schema: z.ZodType<Points<V>>,
  ) {
    const name = `${type.replaceAll("-", "_")}.${field}`;
    const filter = `${name} >= "${from}" AND ${name} < "${end}"`;
    return all(
      (pageToken) =>
        request(
          token,
          `${type}/dataPoints:reconcile?` +
            new URLSearchParams({ filter, ...(pageToken && { pageToken }) }),
          schema,
        ),
      (loaded) => loaded.dataPoints,
    );
  }
  const [steps, active, resting, variability, heart, sleep, sessions] =
    await Promise.all([
      totals("steps", stepDays, 90),
      totals("active-minutes", activeDays, 14),
      records("daily-resting-heart-rate", "date", restingDays),
      records("daily-heart-rate-variability", "date", variabilityDays),
      heartRate(),
      records("sleep", "interval.civil_end_time", sleepSessions),
      records("exercise", "interval.civil_start_time", exercises),
    ]);

  const stepsOn = new Map(
    steps.map((d) => [d.civilStartTime.date, d.steps?.countSum]),
  );
  const activeOn = new Map(
    active.flatMap(({ civilStartTime, activeMinutes }) =>
      activeMinutes
        ? [
            [
              civilStartTime.date,
              // Light movement is not what a daily activity target counts.
              activeMinutes.activeMinutesRollupByActivityLevel
                .filter((l) => l.activityLevel !== "LIGHT")
                .reduce((sum, l) => sum + l.activeMinutesSum, 0),
            ] as const,
          ]
        : [],
    ),
  );
  const restingOn = new Map(
    resting.map(({ dailyRestingHeartRate: d }) => [d.date, d.beatsPerMinute]),
  );
  const variabilityOn = new Map(
    variability.map(({ dailyHeartRateVariability: d }) => [
      d.date,
      d.averageHeartRateVariabilityMilliseconds,
    ]),
  );
  // A night belongs to the day the person woke up.
  const nightOn = new Map<string, Sleep>();
  const weight = ({ metadata, interval }: Sleep) =>
    (metadata?.mainSleep ? dayMs : 0) +
    Date.parse(interval.endTime) -
    Date.parse(interval.startTime);
  for (const { sleep: session } of sleep) {
    const { startTime, endTime, endUtcOffset } = session.interval;
    const length = Date.parse(endTime) - Date.parse(startTime);
    if (session.metadata?.nap || length <= 0 || length > dayMs) continue;
    const day = isoDay(Date.parse(endTime) + endUtcOffset);
    const other = nightOn.get(day);
    if (!other || weight(session) > weight(other)) nightOn.set(day, session);
  }

  const readings: HealthReading[] = [];
  for (let day = from; day < end; day = shiftDay(day, 1)) {
    const night = nightOn.get(day);
    // A whole day without a step is a day without a device.
    const walked = stepsOn.get(day) || null;
    const reading = {
      steps: walked,
      // Sources that measure active time omit days that had none.
      activeMinutes:
        activeOn.get(day) || (walked !== null && activeOn.size ? 0 : null),
      restingHeartRate: plausible("restingHeartRate", restingOn.get(day)),
      hrv: plausible("hrv", variabilityOn.get(day)),
      ...(night ? nightOf(night) : noNight),
      // Google Health has no equivalent of these scores.
      recovery: null,
      strain: null,
      stress: null,
    };
    if (Object.values(reading).some((value) => value !== null))
      readings.push(healthReading.parse({ day, ...reading }));
  }
  return {
    readings,
    heart: heartDays(heart, from, through, timeZone),
    workouts: sessions.flatMap(({ exercise }) => workoutOf(exercise) ?? []),
  };
}
const noNight = {
  bedtimeMinutes: null,
  sleepMinutes: null,
  awakeMinutes: null,
  deepMinutes: null,
  remMinutes: null,
  stages: null,
};
/** A sensor glitch counts as unrecorded rather than failing the whole sync. */
function plausible(measure: "restingHeartRate" | "hrv", value?: number) {
  return healthReading.shape[measure].safeParse(value).data ?? null;
}

export function createGoogleHealth(db: Db, auth: Auth) {
  async function accessToken(userId: string) {
    const [linked] = await db
      .select({ id: account.id })
      .from(account)
      .where(googleAccount(userId))
      .orderBy(desc(account.updatedAt))
      .limit(1);
    if (!linked) throw new GoogleHealthError("reconnect");
    try {
      const { accessToken } = await auth.api.getAccessToken({
        body: { accountId: linked.id, userId },
      });
      return accessToken;
    } catch (error) {
      // Better Auth reports a refresh that Google refused as an API error.
      if (error instanceof Error && error.name === "APIError")
        throw new GoogleHealthError("reconnect");
      throw error;
    }
  }
  return {
    /**
     * Every workout, and readings and heart rate for each recorded day, or a
     * GoogleHealthError.
     */
    async load(
      userId: string,
      from: string,
      through: string,
      timeZone: string,
    ) {
      return fetchImport(await accessToken(userId), from, through, timeZone);
    },
    /**
     * Withdraws the access granted at Google. The caller deletes the stored
     * tokens either way, so a grant that already ended is not a failure.
     */
    async revoke(userId: string) {
      try {
        await fetch("https://oauth2.googleapis.com/revoke", {
          method: "POST",
          body: new URLSearchParams({ token: await accessToken(userId) }),
          signal: AbortSignal.timeout(timeout),
        });
      } catch (error) {
        console.error("Google access was not revoked", {
          error: error instanceof Error && error.name,
        });
      }
    },
  };
}
export type GoogleHealth = ReturnType<typeof createGoogleHealth>;
