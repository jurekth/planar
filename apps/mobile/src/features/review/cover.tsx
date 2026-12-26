import {
  dayParts,
  weekPicture,
  type Chapter,
} from "@newfront/data/review-chapters";
import { longDay } from "@newfront/data/review-days";
import type { WeekReview } from "@newfront/data/review-week";
import { useMemo, useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "../../components/text";
import { Summary } from "../insights/insight-card";
import { Fade } from "./fade";
import { Stage } from "./stage";

/** The week in one sentence and one picture. Touching a day tells that day instead. */
export function Cover({
  week,
  chapters,
  children,
}: {
  week: WeekReview;
  chapters: Chapter[];
  /** The way into the review. */
  children: ReactNode;
}) {
  /** A day of the week shown before isn't in this one, so nothing is pointed at. */
  const [touched, touch] = useState<string | null>(null);
  const at = week.days.findIndex((day) => day === touched);
  const pointed = at < 0 ? null : at;
  const picture = useMemo(() => weekPicture(week), [week]);
  return (
    <View style={styles.cover}>
      {/* Every sentence keeps its place, so that nothing moves between them. */}
      <View accessibilityLiveRegion="polite" style={styles.told}>
        <Told shown={pointed === null}>
          <Summary parts={chapters} />
        </Told>
        {week.days.map((day, i) => {
          const parts = dayParts(week, i);
          return (
            <Told key={day} shown={pointed === i}>
              {parts.length ? (
                <Summary opening={`On ${longDay(day)}, you`} parts={parts} />
              ) : (
                <Text size="section" weight="medium" tone="muted">
                  Nothing was recorded on {longDay(day)}.
                </Text>
              )}
            </Told>
          );
        })}
      </View>
      {children}
      <Stage
        days={week.days}
        picture={picture}
        pointed={pointed}
        onPoint={(i) => touch(i === null ? null : week.days[i]!)}
        style={styles.stage}
      />
    </View>
  );
}

function Told({ shown, children }: { shown: boolean; children: ReactNode }) {
  return (
    <Fade
      to={shown ? 1 : 0}
      // The sentence before leaves at once, so that two never overlap.
      duration={shown ? 350 : 0}
      importantForAccessibility={shown ? "auto" : "no-hide-descendants"}
      style={styles.sentence}
    >
      {children}
    </Fade>
  );
}

const styles = StyleSheet.create({
  cover: { flexGrow: 1, gap: 16 },
  told: { flexDirection: "row", alignItems: "flex-start" },
  /** They lie on top of each other, and the longest one sets the height. */
  sentence: { width: "100%", marginRight: "-100%" },
  stage: { flexGrow: 1, minHeight: 340, marginTop: 8 },
});
