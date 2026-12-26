import { dayRange, dayTitle, weekTitle } from "@newfront/data/days";
import { chaptersOf } from "@newfront/data/review-chapters";
import { useReviewSources } from "@newfront/data/review-sources";
import {
  firstDay,
  lastWeek,
  reviewedWeek,
  reviewWeek,
  type Sources,
} from "@newfront/data/review-week";
import { moveDay, weekStart } from "@newfront/domain";
import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button } from "../../components/controls";
import { DateSteps, DateTitle } from "../../components/pickers";
import { Loaded, PageHead, Screen } from "../../components/screen";
import { Heading, Text } from "../../components/text";
import { useDay, useNavigation } from "../../lib/navigation";
import { useToday } from "../../lib/today";
import { Cover } from "./cover";
import { ReviewArt } from "./review-art";
import { Story } from "./story";

/** Looks back on one week that is over. */
export function ReviewScreen() {
  const query = useReviewSources();
  return (
    <Loaded label="your weekly review" query={query}>
      {(sources) => (
        <Screen>
          <Opening sources={sources} />
        </Screen>
      )}
    </Loaded>
  );
}

/** The week chosen, before looking back on it. */
function Opening({ sources }: { sources: Sources }) {
  const { open: go } = useNavigation();
  const today = useToday();
  const [day, setDay] = useDay();
  const [open, setOpen] = useState(false);
  const latest = lastWeek(today);
  const start = reviewedWeek(day, today);
  const week = useMemo(() => reviewWeek(sources, start), [sources, start]);
  const chapters = useMemo(() => chaptersOf(week), [week]);
  const first = useMemo(() => firstDay(sources), [sources]);
  if (!first || weekStart(first) > latest)
    return (
      <View style={styles.empty}>
        <ReviewArt />
        <Heading size="title" align="center" style={styles.title}>
          {`Your first review comes on ${dayTitle(moveDay(latest, 14))}`}
        </Heading>
        <Text tone="muted" align="center">
          It looks back on what you record this week.
        </Text>
        <View style={styles.action}>
          <Button
            variant="secondary"
            label="Track habits"
            onPress={() => go("/habits")}
          />
        </View>
      </View>
    );
  return (
    <>
      <PageHead
        title={
          <DateTitle
            min={weekStart(first)}
            max={moveDay(latest, 6)}
            value={start}
            onPick={setDay}
          >
            {weekTitle(start, today)}
          </DateTitle>
        }
      >
        <DateSteps
          unit="week"
          atToday={start === latest}
          atStart={start <= weekStart(first)}
          atEnd={start === latest}
          onToday={() => setDay(today)}
          onStep={(by) => setDay(moveDay(start, by * 7))}
        />
      </PageHead>
      {chapters.length ? (
        <Cover week={week} chapters={chapters}>
          <Button label="Look back" onPress={() => setOpen(true)} />
        </Cover>
      ) : (
        <Text size="body" tone="muted">
          Too little was recorded this week
        </Text>
      )}
      {open && (
        <Story
          title={dayRange(start, moveDay(start, 6))}
          week={week}
          chapters={chapters}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  empty: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 24,
  },
  title: { marginTop: 12 },
  action: { marginTop: 12 },
});
