import {
  dayShares,
  mostShapes,
  type Length,
  type Picture,
  type Shape,
} from "@newfront/data/review-chapters";
import { longDay, shortDay } from "@newfront/data/review-days";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View, type ViewStyle } from "react-native";
import { Icon } from "../../components/icon";
import { Text } from "../../components/text";
import { faded, useTheme } from "../../lib/theme";
import { Fade } from "./fade";
import { useMorph, type DrawnDay, type Piece } from "./morph";

const gap = 4;
/** What the names below the days take. */
const labels = 46;
const corner = 14;
const blockCorner = 22;
/** How wide a shape is at most, as a share of the height. Discs leave room to
 * rise, and pills stay slender. */
const widest: Partial<Record<Picture["id"], number>> = {
  sleep: 0.32,
  movement: 0.32,
  mood: 0.48,
};
type Size = { width: number; height: number };

/**
 * The week as seven days side by side, filling the room it gets. A day keeps its
 * place and its shapes in every picture, so going to another one reshapes them
 * rather than replacing them. A day without any makes room for the others.
 */
export function Stage({
  style,
  ...days
}: Omit<Parameters<typeof Days>[0], "size"> & { style?: ViewStyle }) {
  const [size, setSize] = useState<Size | null>(null);
  return (
    <View
      style={style}
      onLayout={({ nativeEvent }) => {
        const { width, height } = nativeEvent.layout;
        setSize({ width, height });
      }}
    >
      {size && <Days {...days} size={size} />}
    </View>
  );
}

function Days({
  days,
  picture,
  size: { width, height },
  pointed = null,
  onPoint,
}: {
  days: string[];
  picture: Picture;
  size: Size;
  /** The day that stands out while the others step back. */
  pointed?: number | null;
  /** Makes the days answer to being touched. */
  onPoint?: (day: number | null) => void;
}) {
  const theme = useTheme();
  const target = useMemo(
    () => draw(picture, { width, height }, theme),
    [picture, width, height, theme],
  );
  const drawn = useMorph(target);
  const insides = useMemo(
    () =>
      picture.shapes.map((shapes, i) =>
        shapes.map(
          ({ inside }, at) =>
            inside && (
              <Inside
                key={picture.id}
                inside={inside}
                width={target[i]!.pieces[at]!.width}
                face={picture.id === "mood"}
              />
            ),
        ),
      ),
    [picture, target],
  );
  return (
    <View style={styles.days}>
      {drawn.map((day, i) => {
        const name = days[i]!;
        const empty = !picture.shapes[i]!.length;
        const label = picture.labels[i]!;
        const content = (
          <Fade
            to={pointed === null || pointed === i ? 1 : 0.25}
            style={styles.day}
          >
            <View style={styles.shapes}>
              {day.pieces.map((piece, at) => (
                <View key={at} style={[styles.piece, look(piece)]}>
                  {piece.height > 0 && <View style={styles.light} />}
                  {insides[i]![at]}
                </View>
              ))}
            </View>
            <Text size="micro" tone="muted" numberOfLines={1}>
              {empty ? shortDay(name)[0] : shortDay(name)}
            </Text>
            <Text
              size="micro"
              weight="semibold"
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
            >
              {label}
            </Text>
          </Fade>
        );
        return onPoint ? (
          <Pressable
            key={name}
            accessibilityRole="button"
            accessibilityLabel={longDay(name)}
            accessibilityState={{ selected: pointed === i }}
            onPress={() => onPoint(pointed === i ? null : i)}
            style={{ width: day.width }}
          >
            {content}
          </Pressable>
        ) : (
          <View
            key={name}
            accessible
            accessibilityLabel={`${longDay(name)}: ${empty ? "Nothing" : label}`}
            style={{ width: day.width }}
          >
            {content}
          </View>
        );
      })}
    </View>
  );
}

const look = ({
  width,
  height,
  lift,
  corners: [topLeft, topRight, bottomRight, bottomLeft],
  color: [red, green, blue, opacity],
}: Piece): ViewStyle => ({
  width,
  height,
  marginBottom: lift,
  borderTopLeftRadius: topLeft,
  borderTopRightRadius: topRight,
  borderBottomRightRadius: bottomRight,
  borderBottomLeftRadius: bottomLeft,
  backgroundColor: `rgba(${Math.round(red!)}, ${Math.round(green!)}, ${Math.round(blue!)}, ${opacity})`,
});
/** The parts of `#rrggbb` or `#rrggbbaa`. */
const colorParts = (color: string) => {
  const part = (at: number) =>
    parseInt(color.slice(1 + at * 2, 3 + at * 2) || "ff", 16);
  return [part(0), part(1), part(2), part(3) / 255];
};

/** Places a picture on a stage of this size. */
function draw(
  picture: Picture,
  size: Size,
  theme: ReturnType<typeof useTheme>,
): DrawnDay[] {
  const tall = size.height - labels;
  const nothing = colorParts(faded(theme.foreground, 0.06));
  return dayShares(picture).map((share, i) => {
    const day = (size.width - (picture.shapes.length - 1) * gap) * share;
    const width = Math.min(day, (widest[picture.id] ?? Infinity) * tall);
    const pixels = (length: Length) =>
      length.tall * tall + length.width * width + length.gap * gap;
    const curve = width / 2;
    const pill = [curve, curve, curve, curve];
    const corners = ({ form }: Shape, at: number) => {
      switch (form) {
        case "arch":
          return [curve, curve, corner, corner];
        case "leaf":
          // They point the other way on every second one, as along a stem.
          return (i + at) % 2
            ? [corner, curve, corner, curve]
            : [curve, corner, curve, corner];
        case "block":
          return [blockCorner, blockCorner, blockCorner, blockCorner];
        default:
          return pill;
      }
    };
    return {
      width: day,
      pieces: Array.from({ length: mostShapes }, (_, at): Piece => {
        const shape = picture.shapes[i]![at];
        if (shape)
          return {
            width,
            height: pixels(shape.height),
            lift: shape.lift ? pixels(shape.lift) : at ? gap : 0,
            corners: corners(shape, at),
            color: colorParts(
              shape.color
                ? theme.hues[shape.color]
                : theme.series[shape.series],
            ),
          };
        const blank = { width, corners: pill, color: nothing };
        if (at) return { ...blank, height: 0, lift: 0 };
        // A day without a mood is a small disc, as far up as an okay one.
        return picture.id === "mood"
          ? { ...blank, height: width, lift: (tall - width) / 2 }
          : { ...blank, height: tall, lift: 0 };
      }),
    };
  });
}

function Inside({
  inside,
  width,
  face,
}: {
  inside: NonNullable<Shape["inside"]>;
  width: number;
  /** The disc is the face, so the icon fills it and its own outline is cut off. */
  face: boolean;
}) {
  const { background } = useTheme();
  return (
    <Fade from={0} to={1} delay={500} duration={700} style={styles.inside}>
      {"more" in inside ? (
        <Text size="small" weight="semibold" color={background}>
          +{inside.more}
        </Text>
      ) : (
        <Icon
          of={inside.icon}
          size={face ? width * 1.4 : Math.min(width * 0.42, 84)}
          color={background}
        />
      )}
    </Fade>
  );
}

const styles = StyleSheet.create({
  days: { ...StyleSheet.absoluteFill, flexDirection: "row", gap },
  day: { flex: 1, alignItems: "center" },
  shapes: {
    flex: 1,
    flexDirection: "column-reverse",
    alignItems: "center",
    marginBottom: 10,
  },
  piece: { overflow: "hidden" },
  /** Lit from above. */
  light: {
    ...StyleSheet.absoluteFill,
    backgroundImage:
      "linear-gradient(rgba(255, 255, 255, 0.16), rgba(255, 255, 255, 0))",
  },
  inside: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
  },
});
