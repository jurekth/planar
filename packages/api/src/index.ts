import { z } from "zod";
import {
  activityId,
  entries,
  entryValue,
  definition,
  change,
  maxActivities,
  healthReading,
  heartDay,
  healthConnection,
  healthSource,
  dayRecord,
  food,
  barcode,
  profile,
  calendarEvent,
  eventChange,
  changeOf,
  todo,
  todoChange,
  project,
  projectChange,
  person,
  personContent,
  goal,
  goalContent,
  dish,
  dishChange,
  recordChange,
  timer,
  timerAction,
  minutesPerDay,
  historyDays,
  notificationRead,
  billingStatus,
} from "@newfront/domain";
import { authorizedContractBase as authorized } from "./routers/base";
const scope = z.object({ workspaceId: z.uuid() });
const day = z.iso.date().refine((value) => !value.startsWith("0000"));
const timeZone = z
  .string()
  .max(64)
  .refine((name) => {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: name });
      return true;
    } catch {
      return false;
    }
  }, "Unknown time zone");
const history = z.object({
  items: z.array(definition),
  rows: z.array(z.object({ day, totals: entries })),
});
export const appContract = {
  workspaces: {
    bootstrap: authorized
      .input(z.void())
      .output(scope.extend({ userId: z.string() })),
  },
  data: {
    export: authorized.input(scope).output(
      z.object({
        profile,
        activities: history,
        health: z.object({
          connection: healthConnection.nullable(),
          readings: z.array(healthReading),
          heart: z.array(heartDay),
        }),
        records: z.array(dayRecord),
        events: z.array(calendarEvent),
        todos: z.array(todo),
        projects: z.array(project),
        people: z.array(person),
        goals: z.array(goal),
        dishes: z.array(dish),
      }),
    ),
  },
  profile: {
    get: authorized.input(scope).output(profile),
    save: authorized
      .errors({
        EXTRAS_REQUIRED: {
          status: 402,
          message: "This theme requires Optional Extras ($25/year).",
        },
      })
      .input(scope.extend(profile.shape))
      .output(z.void()),
  },
  billing: {
    get: authorized.input(scope).output(billingStatus),
    checkout: authorized
      .errors({
        BILLING_UNAVAILABLE: {
          status: 503,
          message: "Billing isn’t configured on this server yet.",
        },
        ALREADY_ACTIVE: {
          status: 409,
          message: "Optional Extras are already active on this workspace.",
        },
      })
      .input(scope)
      .output(
        z.object({
          url: z.url().nullable(),
          activated: z.boolean(),
        }),
      ),
    manage: authorized
      .errors({
        BILLING_UNAVAILABLE: {
          status: 503,
          message: "Billing isn’t configured on this server yet.",
        },
        NO_SUBSCRIPTION: {
          status: 409,
          message: "No active subscription to manage.",
        },
      })
      .input(scope)
      .output(
        z.object({
          url: z.url().nullable(),
          canceled: z.boolean(),
        }),
      ),
  },
  foods: {
    /** Generic foods, best match first. */
    search: authorized
      .input(z.object({ text: z.string().trim().min(1).max(80) }))
      .output(z.array(food)),
    /** Packaged products by name. */
    products: authorized
      .errors({
        SOURCE_UNAVAILABLE: {
          status: 502,
          message: "Open Food Facts didn’t respond.",
        },
      })
      .input(z.object({ text: z.string().trim().min(2).max(80) }))
      .output(z.array(food)),
    /** The packaged product with a barcode, or null when it isn't known. */
    product: authorized
      .errors({
        SOURCE_UNAVAILABLE: {
          status: 502,
          message: "Open Food Facts didn’t respond.",
        },
      })
      .input(z.object({ barcode }))
      .output(food.nullable()),
  },
  records: {
    list: authorized.input(scope).output(z.array(dayRecord)),
    /** Applies all changes or none. */
    save: authorized
      .errors({
        CONFLICT: {
          message: "This record changed elsewhere. Close it and try again.",
        },
      })
      .input(scope.extend({ changes: z.array(recordChange).min(1).max(50) }))
      .output(z.void()),
  },
  /** Saved meals and recipes. */
  dishes: {
    list: authorized.input(scope).output(z.array(dish)),
    save: authorized
      .errors({
        CONFLICT: {
          message: "This changed elsewhere. Close it and try again.",
        },
      })
      .input(scope.extend(dishChange.shape))
      .output(z.void()),
  },
  calendar: {
    list: authorized.input(scope).output(z.array(calendarEvent)),
    /** Applies all changes or none. */
    save: authorized
      .errors({
        CONFLICT: {
          message: "This event changed elsewhere. Close it and try again.",
        },
      })
      .input(scope.extend({ changes: z.array(eventChange).min(1).max(2) }))
      .output(z.void()),
  },
  todos: {
    list: authorized.input(scope).output(z.array(todo)),
    /** Applies all changes or none. */
    save: authorized
      .errors({
        CONFLICT: {
          message: "This todo changed elsewhere. Close it and try again.",
        },
      })
      .input(scope.extend({ changes: z.array(todoChange).min(1).max(2) }))
      .output(z.void()),
  },
  projects: {
    list: authorized.input(scope).output(z.array(project)),
    save: authorized
      .errors({
        CONFLICT: {
          message: "This project changed elsewhere. Close it and try again.",
        },
      })
      .input(scope.extend(projectChange.shape))
      .output(z.void()),
  },
  people: {
    list: authorized.input(scope).output(z.array(person)),
    save: authorized
      .errors({
        CONFLICT: {
          message: "This person changed elsewhere. Close it and try again.",
        },
      })
      .input(scope.extend(changeOf(personContent).shape))
      .output(z.void()),
  },
  goals: {
    list: authorized.input(scope).output(z.array(goal)),
    save: authorized
      .errors({
        CONFLICT: {
          message: "This goal changed elsewhere. Close it and try again.",
        },
      })
      .input(scope.extend(changeOf(goalContent).shape))
      .output(z.void()),
  },
  notifications: {
    /** The keys of notifications already read. */
    read: authorized.input(scope).output(z.array(z.string())),
    markRead: authorized
      .input(
        scope.extend({ items: z.array(notificationRead).min(1).max(1000) }),
      )
      .output(z.void()),
  },
  health: {
    list: authorized.input(scope).output(
      z.object({
        connection: healthConnection.nullable(),
        readings: z.array(healthReading),
        /** Whether this server offers Google Health and the user granted access. */
        google: z.enum(["unavailable", "available", "linked"]),
      }),
    ),
    /** Heart rate through one day, or null where none was recorded. */
    heart: authorized.input(scope.extend({ day })).output(heartDay.nullable()),
    sync: authorized
      .errors({
        CONFLICT: {
          message: "Disconnect Google Health before using demo data.",
        },
        RECONNECT: {
          status: 409,
          message: "Google access ended. Reconnect to keep syncing.",
        },
        PERMISSION: {
          status: 409,
          message:
            "Google Health needs all three permissions. Reconnect and select each one.",
        },
        NO_HEALTH_ACCOUNT: {
          status: 409,
          message:
            "Sign in to the Google Health app with this Google account, then sync again.",
        },
        SOURCE_UNAVAILABLE: {
          status: 502,
          message: "Google Health didn’t respond as expected. Try again later.",
        },
      })
      .input(
        scope.extend({
          source: healthSource,
          /** Where the person is, which decides when their days begin. */
          timeZone,
        }),
      )
      .output(z.void()),
    disconnect: authorized
      .input(scope.extend({ source: healthSource }))
      .output(z.void()),
  },
  timer: {
    get: authorized.input(scope).output(timer.nullable()),
    start: authorized
      .errors({ CONFLICT: { message: "Another timer is already running." } })
      .input(scope.extend(timer.shape))
      .output(z.void()),
    /** Applies an action at the time it was chosen and returns the timer it leaves. */
    adjust: authorized
      .errors({ CONFLICT: { message: "This timer has changed." } })
      .input(
        scope.extend({
          id: z.uuid(),
          action: timerAction,
          at: z.iso.datetime(),
        }),
      )
      .output(timer),
    /** Ends the timer and adds its minutes to a day, or drops them for null. */
    stop: authorized
      .errors({
        CONFLICT: { message: "This timer was already stopped." },
        DAY_FULL: {
          status: 409,
          message: "That day doesn’t have this much time left.",
        },
      })
      .input(
        scope.extend({
          id: z.uuid(),
          entry: z
            .object({ day, minutes: z.int().min(1).max(minutesPerDay) })
            .nullable(),
        }),
      )
      .output(z.void()),
  },
  tracker: {
    list: authorized
      .input(
        scope.extend({ through: day, days: z.int().min(1).max(historyDays) }),
      )
      .output(
        history.extend({
          /** Earliest recorded day, or null without any history. */
          first: day.nullable(),
        }),
      ),
    setEntry: authorized
      .errors({
        CONFLICT: {
          message: "Activity changed. Check the latest values and try again.",
        },
      })
      .input(
        scope.extend({
          day,
          id: activityId,
          previous: entryValue.nullable(),
          value: entryValue.nullable(),
        }),
      )
      .output(z.void()),
    configure: authorized
      .errors({
        CONFLICT: { message: "Activity changed or name already in use." },
        IN_USE: {
          status: 409,
          message: "Clear all entries before removing this activity.",
        },
        TIMING: {
          status: 409,
          message: "Stop this activity’s timer first.",
        },
      })
      .input(
        scope.extend({ changes: z.array(change).min(1).max(maxActivities) }),
      )
      .output(z.void()),
  },
};
/**
 * What the phone app names as its origin. It sends this itself, in `expo-origin`,
 * because only browsers send `Origin`.
 */
export const appOrigin = "planar://";
