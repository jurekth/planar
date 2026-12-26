import { extrasPriceAnnual, type ItemColor } from "@newfront/domain";
import {
  BellIcon,
  CalendarIcon,
  ConnectionsIcon,
  FileIcon,
  HabitsIcon,
  HealthIcon,
  HelpIcon,
  InsightsIcon,
  LockIcon,
  MealsIcon,
  ReviewIcon,
  ShieldCheckIcon,
  SoundIcon,
} from "@newfront/ui/components/icons";

export type PublicRoutePath =
  | "/"
  | "/features"
  | "/mobile"
  | "/pricing"
  | "/changelog"
  | "/faq"
  | "/privacy"
  | "/terms"
  | "/contact";

export const publicNav: readonly { to: PublicRoutePath; label: string }[] = [
  { to: "/features", label: "Features" },
  { to: "/mobile", label: "Mobile" },
  { to: "/pricing", label: "Pricing" },
  { to: "/privacy", label: "Privacy" },
  { to: "/faq", label: "FAQ" },
];

export const footerColumns = [
  {
    title: "Product",
    links: [
      { to: "/" as PublicRoutePath, label: "Overview" },
      { to: "/features" as PublicRoutePath, label: "Features" },
      { to: "/mobile" as PublicRoutePath, label: "Mobile" },
      { to: "/pricing" as PublicRoutePath, label: "Pricing" },
      { to: "/changelog" as PublicRoutePath, label: "Changelog" },
    ],
  },
  {
    title: "Trust & Data",
    links: [
      { to: "/privacy" as PublicRoutePath, label: "Privacy policy" },
      { to: "/terms" as PublicRoutePath, label: "Terms of service" },
      {
        to: "/privacy" as PublicRoutePath,
        hash: "health-connections",
        label: "Health & wearables",
      },
      {
        to: "/privacy" as PublicRoutePath,
        hash: "export",
        label: "CSV & JSON export",
      },
    ],
  },
  {
    title: "Support",
    links: [
      { to: "/faq" as PublicRoutePath, label: "FAQ" },
      { to: "/contact" as PublicRoutePath, label: "Contact" },
    ],
  },
] as const;

export const scoreFormulas = [
  {
    score: "Sleep",
    color: "purple" as ItemColor,
    part: "Duration",
    points: 50,
    full: "7h 30m",
    zero: "4h",
  },
  {
    score: "Sleep",
    color: "purple" as ItemColor,
    part: "Bedtime consistency",
    points: 30,
    full: "Within 15m of usual",
    zero: "2h off usual",
  },
  {
    score: "Sleep",
    color: "purple" as ItemColor,
    part: "Interruptions",
    points: 20,
    full: "15m awake or less",
    zero: "1h 15m awake",
  },
  {
    score: "Activity",
    color: "orange" as ItemColor,
    part: "Steps",
    points: 50,
    full: "8,000 steps",
    zero: "0 steps",
  },
  {
    score: "Activity",
    color: "orange" as ItemColor,
    part: "Active time",
    points: 50,
    full: "30m moderate/vigorous",
    zero: "0m",
  },
] as const;

export const biologicalAgeMethods = [
  {
    method: "Wearable",
    color: "blue" as ItemColor,
    updates: "Every day",
    needs:
      "21 of the last 30 days with sleep, steps, active time and resting heart rate",
    detail:
      "Planar's own 30-day estimate comparing time asleep, bedtime variance, steps, weekly active minutes, resting heart rate and optional strength workouts against a typical adult.",
  },
  {
    method: "Blood tests",
    color: "teal" as ItemColor,
    updates: "With each check-up",
    needs: "Nine standard blood markers recorded within 180 days of each other",
    detail:
      "Published PhenoAge formula (Levine 2018) from calendar age and albumin, creatinine, fasting glucose, C-reactive protein, lymphocytes, MCV, RDW, alkaline phosphatase and white blood cells.",
  },
] as const;

export const featureAreas = [
  {
    id: "planning",
    icon: CalendarIcon,
    color: "blue" as ItemColor,
    name: "Calendar, Todos & People",
    points: [
      "Day, week and month calendar with drag-to-move, resize and repeats",
      "Due todos sit beside all-day events; drag to reschedule",
      "Projects, milestones, subtodos and non-piling repeating tasks",
      "Private People list with birthday reminders",
    ],
  },
  {
    id: "habits",
    icon: HabitsIcon,
    color: "green" as ItemColor,
    name: "Habits & Focus Timer",
    points: [
      "Yes/no, duration, quantity and 1–5 rating habits with 365-day grids",
      "Countdown, Pomodoro (25/5, 50/10, 90/20) and open timer synced across devices",
      "Ambient mixer (rain, waves, wind, fire, noise) plus Drift, Piano and Lo-fi",
    ],
  },
  {
    id: "health",
    icon: HealthIcon,
    color: "purple" as ItemColor,
    name: "Health, Sleep & Biological Age",
    points: [
      "Sync sleep stages, steps, active time, heart rate and workouts with Google Health",
      "See how sleep and activity scores are calculated",
      "Wearable 30-day Biological Age or Blood-Test PhenoAge (Levine 2018)",
    ],
  },
  {
    id: "training",
    icon: MealsIcon,
    color: "pink" as ItemColor,
    name: "Meals, Workouts & Clinical",
    points: [
      "~12,000 USDA foods, Open Food Facts, barcode scan, recipes and 54 nutrients",
      "Workouts with distance/pace, strength sets, PR badges and 12-week trends",
      "Compare lab results with each lab’s reference range",
    ],
  },
  {
    id: "insights",
    icon: InsightsIcon,
    color: "teal" as ItemColor,
    name: "Goals, Insights & Weekly Review",
    points: [
      "Find links between habits, food, sleep, activity and mood",
      "Weekend vs. weekday shifts, recent trends and goal pace",
      "Animated Monday–Sunday Weekly Review chapters",
    ],
  },
] as const;

export const plans = [
  {
    name: "Planar",
    color: "green",
    price: 0,
    period: "forever",
    summary:
      "Plan your day, log habits and meals, sync Google Health and review your week.",
  },
  {
    name: "Optional Extras",
    color: "purple",
    price: extrasPriceAnnual,
    period: "per year",
    summary:
      "Add OLED, Paper, Midnight and Forest themes, extra focus sounds, scheduled backups and printable reviews. Cancel anytime.",
  },
] as const;

export const planComparison = [
  {
    group: "Included in every plan",
    items: [
      "Private workspace without ads",
      "Calendar, todos, projects and people",
      "Habits, goals and a year of history",
      "Light and Dark themes",
      "Focus timer, Pomodoro and ambient sounds",
      "Google Health sync",
      "Sleep and activity scores, biological age",
      "Food diary, recipes and 54 nutrients",
      "Workouts, personal records and lab results",
      "Insights and weekly review",
      "Android companion and local reminders",
      "CSV and JSON export",
    ].map((feature) => ({ feature, included: [true, true] })),
  },
  {
    group: "Optional extras",
    items: [
      "Additional themes (OLED, Paper, Midnight, Forest)",
      "Extra focus sounds and music",
      "Scheduled encrypted backups",
      "Weekly and annual PDF reviews",
      "Early beta access and supporter badge",
    ].map((feature) => ({ feature, included: [false, true] })),
  },
];

export type FaqCategory =
  | "All"
  | "Getting started"
  | "Health & wearables"
  | "Privacy & data"
  | "Pricing"
  | "Mobile";

export const faqCategories: readonly FaqCategory[] = [
  "All",
  "Getting started",
  "Health & wearables",
  "Privacy & data",
  "Pricing",
  "Mobile",
];

export const faqItems: readonly {
  id: string;
  category: Exclude<FaqCategory, "All">;
  question: string;
  answer: string;
  featured?: boolean;
}[] = [
  {
    id: "is-planar-really-free",
    category: "Pricing",
    featured: true,
    question: "What’s included for free?",
    answer: `Planning, habits, Light and Dark themes, health sync, nutrition, workouts, lab results, insights and export are always free. Optional Extras ($${extrasPriceAnnual}/year) add extra themes (OLED, Paper, Midnight, Forest), focus sounds, printable reviews and automatic backups.`,
  },
  {
    id: "supported-hardware",
    category: "Health & wearables",
    featured: true,
    question: "Which health platforms can I connect?",
    answer:
      "Connect Google Health to import sleep, steps, active time, heart rate and workouts. The readings you see depend on what your device records.",
  },
  {
    id: "try-without-wearable",
    category: "Getting started",
    featured: true,
    question: "Do I need a smartwatch to use Planar?",
    answer:
      "No. You can record habits, meals and workouts by hand. Demo Health also lets you try the health screens with sample data.",
  },
  {
    id: "health-disconnect",
    category: "Health & wearables",
    question: "What happens if I disconnect a health provider?",
    answer:
      "Disconnecting revokes access and removes imported readings and unedited workouts. Your own entries stay untouched.",
  },
  {
    id: "biological-age",
    category: "Health & wearables",
    question: "How does Biological Age work?",
    answer:
      "Choose Blood tests (Levine 2018 PhenoAge from 9 markers) or Wearable (30-day sleep, steps, active minutes, heart rate and strength averages). Both are estimates, not medical diagnoses.",
  },
  {
    id: "privacy-model",
    category: "Privacy & data",
    featured: true,
    question: "Who can see my data?",
    answer:
      "Only you. Each account is a private workspace with no social feed, no ads and no AI training on your records.",
  },
  {
    id: "export-data",
    category: "Privacy & data",
    featured: true,
    question: "Can I export all of my data?",
    answer:
      "Yes, always for free. Export every record as CSV or JSON anytime from Connections.",
  },
  {
    id: "food-sources",
    category: "Privacy & data",
    question: "Where does food nutrition data come from?",
    answer:
      "~12,000 generic foods from USDA FoodData Central run locally on Planar's server. Packaged items query Open Food Facts using only your search text or barcode.",
  },
  {
    id: "insights-threshold",
    category: "Getting started",
    question: "Why don't Insights appear on day one?",
    answer:
      "Summaries need 5 days of records and cross-area Links require 14 shared days (5 on each side) to avoid noisy guesses.",
  },
  {
    id: "billing-cancel",
    category: "Pricing",
    question: "What happens if I cancel Optional Extras?",
    answer:
      "Your records stay in place and the free features keep working. Paid themes return to Light or Dark, and standard sounds stay available.",
  },
  {
    id: "mobile-platforms",
    category: "Mobile",
    question: "Which phones are supported?",
    answer:
      "Use the Android companion for local reminders and a synced timer. On iPhone, open Planar in Safari.",
  },
];

export type ChangelogTag =
  "All" | "Launch" | "Health" | "Planning" | "Insights" | "Mobile";

export const changelogTags: readonly ChangelogTag[] = [
  "All",
  "Launch",
  "Health",
  "Planning",
  "Insights",
  "Mobile",
];

export const changelogEntries: readonly {
  version: string;
  date: string;
  title: string;
  tag: Exclude<ChangelogTag, "All">;
  color: ItemColor;
  summary: string;
  highlights: readonly string[];
}[] = [
  {
    version: "1.0.0",
    date: "December 2026",
    title: "Planar 1.0 is here",
    tag: "Launch",
    color: "blue",
    summary:
      "The web app and Android companion share one workspace. Try Demo Health, connect Google Health or export your records as CSV or JSON.",
    highlights: [
      "See scores, events, todos, habits and meals together on Dashboard",
      "Use every core feature for free",
      "Complete light and dark themes, reduced-motion mode and full keyboard navigation (Ctrl K)",
    ],
  },
  {
    version: "0.9.4",
    date: "November 2026",
    title: "Weekly Review chapters & animated day shapes",
    tag: "Insights",
    color: "orange",
    summary:
      "Look back on every finished Monday–Sunday week as a calm, interactive visual story.",
    highlights: [
      "Five morphing chapters — Sleep, Movement, Habits, Todos and Mood — drawn in each area's signature color",
      "Compare sleep and steps against the four weeks prior without charts getting in the way",
      "Hover, tap, swipe or use arrow keys to inspect any day or jump straight to a chapter",
    ],
  },
  {
    version: "0.9.0",
    date: "October 2026",
    title: "Cross-device Focus Timer & Web Audio soundscapes",
    tag: "Planning",
    color: "yellow",
    summary:
      "Time any duration habit with countdown, Pomodoro rounds or open sessions — synced live between web and mobile.",
    highlights: [
      "Preset 25/5, 50/10 and 90/20 Pomodoro intervals plus optional 3× long breaks every fourth round",
      "Built-in ambient mixer combining rain, waves, wind, fire and noise with Drift, Piano or Lo-fi music",
      "Pause, +5m extend, skip and full-screen focus mode with automatic wake lock",
    ],
  },
  {
    version: "0.8.5",
    date: "September 2026",
    title: "Dual Biological Age & Clinical lab tracking",
    tag: "Health",
    color: "teal",
    summary:
      "Choose between daily Wearable Biological Age and clinical PhenoAge (Levine 2018) from blood tests.",
    highlights: [
      "Track blood panels and vitals with per-result laboratory reference ranges and visual range sliders",
      "Breakdown view shows exactly how many years each biomarker or 30-day average adds or removes",
      "Days that stood out surfaces unusual days compared against your 90-day personal baseline",
    ],
  },
  {
    version: "0.8.0",
    date: "August 2026",
    title: "Meals diary with 54 nutrients, recipes & barcode scan",
    tag: "Health",
    color: "pink",
    summary:
      "Log food in seconds using ~12,000 USDA generic foods, Open Food Facts packaged items and saved multi-serving recipes.",
    highlights: [
      "Track calories, protein, carbs, fat plus 50 vitamins, minerals, fats and essential amino acids",
      "Save frequently eaten meals or compute per-serving nutrition automatically from recipe ingredients",
      "Copy yesterday's breakfast, lunch, dinner or snack in a single tap",
    ],
  },
  {
    version: "0.7.2",
    date: "July 2026",
    title: "Android companion and Google Health sync",
    tag: "Mobile",
    color: "purple",
    summary: "Log on Android and keep reminders on your phone.",
    highlights: [
      "Schedules local reminders 30 days ahead: 15 minutes before timed events and 9:00 AM for all-day items",
      "Renders the exact same focus timer soundscapes locally for smooth playback",
      "Import sleep, steps and workouts from Google Health",
    ],
  },
  {
    version: "0.6.5",
    date: "June 2026",
    title: "Projects, milestones, subtodos & smart repeating tasks",
    tag: "Planning",
    color: "green",
    summary:
      "Organize complex work alongside everyday errands without cluttering your calendar.",
    highlights: [
      "Group todos by project and milestone with progress counts and persistent sort preferences",
      "Repeating todos schedule from the later of due date or completion date so missed tasks never pile up",
      "Drag due todos directly across Calendar days to reschedule",
    ],
  },
];

export const mobileHighlights = [
  {
    icon: BellIcon,
    color: "blue",
    title: "Reminders on your phone",
    text: "Get a reminder 15 minutes before an event, or at 9 AM for birthdays and all-day events. Android schedules the next 30 days locally.",
  },
  {
    icon: SoundIcon,
    color: "yellow",
    title: "One focus timer",
    text: "Start a Pomodoro at your desk and finish on your phone. Mix rain, waves, wind or music while you work.",
  },
  {
    icon: ConnectionsIcon,
    color: "purple",
    title: "Google Health",
    text: "Bring in sleep, steps, heart rate and workouts. Choose what to record by hand.",
  },
  {
    icon: ShieldCheckIcon,
    color: "green",
    title: "One private workspace",
    text: "Sign in with the same account on Android and the web. Both are free to use.",
  },
] as const;

export const trustSummary = [
  {
    icon: LockIcon,
    title: "Private workspace",
    text: "Only your account can open your records. Planar has no public profiles or social feed.",
  },
  {
    icon: ConnectionsIcon,
    title: "Optional health sync",
    text: "Connect Google Health for read-only access. Disconnect to remove imports and keep your own entries.",
  },
  {
    icon: FileIcon,
    title: "Free export",
    text: "Download all your records as CSV or JSON from Connections at any time.",
  },
] as const;

export const supportEmail = "support@getplanar.app";

export function emailDraft(to: string, subject: string, body: string) {
  return (
    "mailto:" +
    to +
    "?subject=" +
    encodeURIComponent(subject) +
    "&body=" +
    encodeURIComponent(body)
  );
}

export const contactChannels = [
  {
    id: "support",
    color: "blue",
    icon: HelpIcon,
    title: "Support",
    email: supportEmail,
    note: "Workspace, wearables or optional extras.",
  },
  {
    id: "privacy",
    color: "green",
    icon: LockIcon,
    title: "Privacy",
    email: "privacy@getplanar.app",
    note: "Data requests and account deletion.",
  },
  {
    id: "security",
    color: "purple",
    icon: ShieldCheckIcon,
    title: "Security",
    email: "security@getplanar.app",
    note: "Vulnerability reports.",
  },
  {
    id: "feedback",
    color: "pink",
    icon: ReviewIcon,
    title: "General",
    email: "hello@getplanar.app",
    note: "Press, feedback and partnerships.",
  },
] as const;
