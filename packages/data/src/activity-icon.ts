import type { Activity, ActivityIconName, Kind } from "@newfront/domain";
import {
  EnergyIcon,
  itemIcons,
  MoodIcon,
  type ClockIcon,
} from "@newfront/ui/components/icons";

export const glyphs: Record<ActivityIconName, typeof ClockIcon> = itemIcons;
/** What an activity shows until an icon is chosen. */
export const kindIcons = {
  time: "clock",
  count: "number",
  answer: "check",
  rating: "star",
} as const satisfies Record<Kind, ActivityIconName>;
/** Ratings drawn as faces rather than numbers. */
export const ratingFaces: Partial<Record<Activity["id"], typeof MoodIcon>> = {
  mood: MoodIcon,
  energy: EnergyIcon,
};
export function activityIcon(item: Activity) {
  return glyphs[item.icon];
}
