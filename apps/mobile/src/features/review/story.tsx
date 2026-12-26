import { weekPicture, type Chapter } from "@newfront/data/review-chapters";
import type { WeekReview } from "@newfront/data/review-week";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
} from "@newfront/ui/components/icons";
import { useMemo, useRef, useState } from "react";
import {
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, IconButton } from "../../components/controls";
import { Icon } from "../../components/icon";
import { Heading, Text } from "../../components/text";
import { useTheme } from "../../lib/theme";
import { Summary } from "../insights/insight-card";
import { Fade } from "./fade";
import { Stage } from "./stage";

/** A touch that moves farther than this turns the page. */
const swipe = 48;

/**
 * The review over the whole screen, one chapter at a time. It never moves on by
 * itself. Each page reshapes the days of the one before, until the last puts the
 * whole week together.
 */
export function Story({
  title,
  week,
  chapters,
  onClose,
}: {
  /** The week it is about. */
  title: string;
  week: WeekReview;
  chapters: Chapter[];
  onClose: () => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [at, setAt] = useState(0);
  const whole = useMemo(() => weekPicture(week), [week]);
  const last = chapters.length;
  const chapter = chapters[at];
  const turn = (by: 1 | -1) =>
    setAt((page) => Math.max(0, Math.min(last, page + by)));
  const turning = useRef(turn);
  turning.current = turn;
  const [responder] = useState(() =>
    PanResponder.create({
      // Up and down scrolls a page that doesn't fit.
      onMoveShouldSetPanResponderCapture: (_, { dx, dy }) =>
        Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy),
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: (_, { dx }) => {
        if (Math.abs(dx) > swipe) turning.current(dx < 0 ? 1 : -1);
      },
    }),
  );
  return (
    <Modal
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      backdropColor={theme.background}
      onRequestClose={onClose}
    >
      <View
        {...responder.panHandlers}
        style={[styles.frame, { paddingTop: insets.top + 12 }]}
      >
        <View style={styles.edge}>
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={`Page ${at + 1} of ${last + 1}`}
            style={styles.progress}
          >
            {Array.from({ length: last + 1 }, (_, i) => (
              <View
                key={i}
                style={[
                  styles.part,
                  {
                    backgroundColor: i <= at ? theme.foreground : theme.control,
                  },
                ]}
              />
            ))}
          </View>
          <View style={styles.head}>
            <Text
              tone="muted"
              accessibilityLabel={`Weekly review, ${title}`}
              style={styles.title}
            >
              {title}
            </Text>
            <IconButton
              label="Previous"
              icon={ChevronLeftIcon}
              disabled={at === 0}
              onPress={() => turn(-1)}
            />
            <IconButton
              label="Next"
              icon={ChevronRightIcon}
              disabled={at === last}
              onPress={() => turn(1)}
            />
            <IconButton label="Close" icon={CloseIcon} onPress={onClose} />
          </View>
        </View>
        <ScrollView contentContainerStyle={styles.scrolled}>
          {/* The left third goes back and the rest goes on, as in other stories. */}
          <Pressable
            accessible={false}
            onPress={({ nativeEvent }) =>
              turn(nativeEvent.pageX < width / 3 ? -1 : 1)
            }
            style={[
              styles.edge,
              styles.page,
              { paddingBottom: insets.bottom + 20 },
            ]}
          >
            <View key={at} accessibilityLiveRegion="polite">
              {chapter ? (
                <Words chapter={chapter} />
              ) : (
                <>
                  <Fade from={0} duration={900}>
                    <Summary
                      parts={chapters}
                      onSelect={setAt}
                      size="headline"
                      style={styles.summary}
                    />
                  </Fade>
                  <Fade from={0} delay={250} duration={900} style={styles.done}>
                    <Button label="Done" onPress={onClose} />
                  </Fade>
                </>
              )}
            </View>
            <Stage
              days={week.days}
              picture={chapter?.picture ?? whole}
              style={styles.stage}
            />
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
}

function Words({
  chapter: {
    series,
    color,
    figure,
    words: [before, after],
    note,
    legend,
  },
}: {
  chapter: Chapter;
}) {
  const theme = useTheme();
  const own = theme.series[series];
  return (
    <>
      <Fade from={0} duration={900}>
        <Heading style={styles.sentence}>
          You {before}{" "}
          <Heading
            color={color ? theme.hues[color] : own}
            style={styles.sentence}
          >
            {figure}
          </Heading>
          {after && " " + after}
        </Heading>
      </Fade>
      <Fade from={0} delay={250} duration={900}>
        {note && (
          <Text size="body" tone="muted" style={styles.note}>
            {note}
          </Text>
        )}
        {legend && (
          <View style={styles.legend}>
            {legend.map(({ id, color, icon, name, detail }) => (
              <View key={id} accessible style={styles.entry}>
                <Icon
                  of={icon}
                  size={18}
                  color={color ? theme.hues[color] : own}
                />
                <Text
                  size="body"
                  weight="medium"
                  numberOfLines={1}
                  style={styles.name}
                >
                  {name}
                </Text>
                <Text size="body" tone="muted">
                  {detail}
                </Text>
              </View>
            ))}
          </View>
        )}
      </Fade>
    </>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1 },
  edge: { paddingHorizontal: 20 },
  progress: { flexDirection: "row", gap: 4, marginBottom: 6 },
  part: { flex: 1, height: 4, borderRadius: 2 },
  head: { flexDirection: "row", alignItems: "center", marginRight: -10 },
  title: { flex: 1 },
  scrolled: { flexGrow: 1 },
  page: { flexGrow: 1, paddingTop: 20 },
  sentence: { fontSize: 32, lineHeight: 38, letterSpacing: -0.9 },
  summary: { fontSize: 24, lineHeight: 32 },
  done: { alignSelf: "flex-start", minWidth: 120, marginTop: 20 },
  note: { marginTop: 12 },
  legend: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 20,
    rowGap: 6,
    marginTop: 12,
  },
  entry: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    maxWidth: "100%",
  },
  name: { flexShrink: 1 },
  stage: { flexGrow: 1, minHeight: 280, marginTop: 28 },
});
