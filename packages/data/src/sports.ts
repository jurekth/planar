import { amount, type Format, type Series } from "./vitals";
import { sportIds, sports, type Sport } from "@newfront/domain";
import {
  ActivityIcon,
  BallIcon,
  BikeIcon,
  ClimbIcon,
  DumbbellIcon,
  FootballIcon,
  MountainIcon,
  MusicIcon,
  RacketIcon,
  RowIcon,
  RunIcon,
  SnowIcon,
  StepsIcon,
  SwimIcon,
  TimerIcon,
  YogaIcon,
} from "@newfront/ui/components/icons";

/** Related sports share a color. The icon and name tell them apart. */
export const sportLooks: Record<
  Sport,
  { icon: typeof RunIcon; series: Series }
> = {
  running: { icon: RunIcon, series: "footSports" },
  walking: { icon: StepsIcon, series: "footSports" },
  hiking: { icon: MountainIcon, series: "footSports" },
  cycling: { icon: BikeIcon, series: "glideSports" },
  swimming: { icon: SwimIcon, series: "glideSports" },
  rowing: { icon: RowIcon, series: "glideSports" },
  skiing: { icon: SnowIcon, series: "glideSports" },
  strength: { icon: DumbbellIcon, series: "powerSports" },
  intervals: { icon: TimerIcon, series: "powerSports" },
  climbing: { icon: ClimbIcon, series: "powerSports" },
  yoga: { icon: YogaIcon, series: "playSports" },
  dance: { icon: MusicIcon, series: "playSports" },
  football: { icon: FootballIcon, series: "playSports" },
  basketball: { icon: BallIcon, series: "playSports" },
  tennis: { icon: RacketIcon, series: "playSports" },
  other: { icon: ActivityIcon, series: "playSports" },
};

type Pace = {
  label: "Pace" | "Speed";
  of: (minutes: number, kilometers: number) => number;
  format: Format;
};
const paceOver = (kilometers: number, name: string): Pace => ({
  label: "Pace",
  of: (minutes, distance) => (minutes / distance) * kilometers,
  format: (minutes) => {
    const seconds = Math.round(minutes * 60);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} /${name}`;
  },
});
const speed: Pace = {
  label: "Speed",
  of: (minutes, distance) => distance / (minutes / 60),
  format: (value) => amount(value, "km/h"),
};
/** How fast a sport is usually said to go. */
export function paceOf(sport: Sport): Pace | null {
  if (sports[sport].measures !== "distance") return null;
  switch (sport) {
    case "cycling":
    case "skiing":
      return speed;
    case "swimming":
      return paceOver(0.1, "100 m");
    case "rowing":
      return paceOver(0.5, "500 m");
    default:
      return paceOver(1, "km");
  }
}

/** Every sport, the most recorded ones first. */
export function bySessions(recorded: Sport[]) {
  const count = (id: Sport) => recorded.filter((sport) => sport === id).length;
  return sportIds.toSorted((a, b) => count(b) - count(a));
}
