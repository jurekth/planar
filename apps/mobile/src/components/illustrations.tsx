import type { Series } from "@newfront/data/vitals";
import type { ReactNode } from "react";
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";
import { faded, useTheme } from "../lib/theme";

/**
 * Each drawing previews what its screen shows once there is data, like the web app's.
 * They are decoration: the text beside them says the same.
 */
export function Art({ glow, children }: { glow: Series; children: ReactNode }) {
  const color = useTheme().series[glow];
  return (
    <Svg
      width={288}
      height={180}
      viewBox="0 0 320 200"
      fill="none"
      strokeWidth={3.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      importantForAccessibility="no-hide-descendants"
    >
      <Defs>
        <RadialGradient id="glow" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={color} stopOpacity={0.3} />
          <Stop offset="0.55" stopColor={color} stopOpacity={0.13} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={160} cy={102} rx={158} ry={98} fill="url(#glow)" />
      {children}
    </Svg>
  );
}
/** Puts a piece's origin somewhere on the drawing. */
export const Part = ({
  at,
  tilt = 0,
  children,
}: {
  at: [number, number];
  tilt?: number;
  children: ReactNode;
}) => (
  <G transform={`translate(${at[0]} ${at[1]}) rotate(${tilt})`}>{children}</G>
);
/** What paper is filled with, and the edge that lifts it off the page. */
export function usePaper() {
  const { popover, border } = useTheme();
  return { fill: popover, stroke: border, strokeWidth: 1 };
}
/** A sheet of paper centred on the origin. */
export function Sheet({ w, h, r = 16 }: { w: number; h: number; r?: number }) {
  return (
    <Rect {...usePaper()} x={-w / 2} y={-h / 2} width={w} height={h} rx={r} />
  );
}
/** A line of text. */
export function Words({
  x,
  y,
  w,
  h = 6,
}: {
  x: number;
  y: number;
  w: number;
  h?: number;
}) {
  const { pressed } = useTheme();
  return <Rect fill={pressed} x={x} y={y} width={w} height={h} rx={h / 2} />;
}
export function Sparkle({
  x,
  y,
  r = 7,
  fill,
}: {
  x: number;
  y: number;
  r?: number;
  fill: string;
}) {
  const k = r * 0.2;
  return (
    <Path
      fill={fill}
      d={`M${x} ${y - r}Q${x + k} ${y - k} ${x + r} ${y}Q${x + k} ${y + k} ${x} ${y + r}Q${x - k} ${y + k} ${x - r} ${y}Q${x - k} ${y - k} ${x} ${y - r}Z`}
    />
  );
}
/** A ring around the origin, filled for a share of its circle. */
export function Ring({
  r,
  width,
  share,
  series,
}: {
  r: number;
  width: number;
  /** Out of 100. */
  share: number;
  series: Series;
}) {
  const color = useTheme().series[series];
  const around = 2 * Math.PI * r;
  return (
    <G strokeWidth={width}>
      <Circle r={r} stroke={faded(color, 0.18)} />
      <Circle
        r={r}
        stroke={color}
        strokeDasharray={[(share / 100) * around, around]}
        transform="rotate(-90)"
      />
    </G>
  );
}
/** Bars that stand on `y`, each with its color and height. */
export function Bars({
  bars,
  x,
  y,
  width,
  gap,
}: {
  bars: readonly (readonly [Series, number])[];
  x: number;
  y: number;
  width: number;
  gap: number;
}) {
  const theme = useTheme();
  return bars.map(([series, height], i) => (
    <Rect
      key={i}
      fill={theme.series[series]}
      x={x + i * (width + gap)}
      y={y - height}
      width={width}
      height={height}
      rx={Math.min(width / 2.4, 5)}
    />
  ));
}
/** Rows of day squares, shaded from 0 for blank to 3. */
export function Squares({
  rows,
  size,
  gap,
}: {
  rows: number[][];
  size: number;
  gap: number;
}) {
  const theme = useTheme();
  return rows.map((row, y) =>
    row.map((shade, x) => (
      <Rect
        key={x + "." + y}
        fill={shade ? theme.series.inRange : theme.pressed}
        opacity={[1, 0.3, 0.6, 1][shade]}
        x={x * (size + gap)}
        y={y * (size + gap)}
        width={size}
        height={size}
        rx={size * 0.32}
      />
    )),
  );
}
const heart =
  "M0 21C-17 9-25 1-25-10A13 13 0 0 1 0-15.5A13 13 0 0 1 25-10C25 1 17 9 0 21Z";
const crescent = "M6-22A23 23 0 1 0 22 11A19 19 0 0 1 6-22Z";
/** Where stars stand, and how large they are. */
const stars = [
  [-70, -8, 1.6],
  [-60, -46, 1.2],
  [62, -10, 1.8],
  [76, -40, 1.3],
  [-34, 6, 1.2],
  [50, 14, 1.2],
];
/** A night sky around the origin, with the moon and stars. It is dark in either theme. */
function Night({ w, h, r }: { w: number; h: number; r: number }) {
  return (
    <>
      <Defs>
        <ClipPath id="window">
          <Rect x={-w / 2} y={-h / 2} width={w} height={h} rx={r} />
        </ClipPath>
        <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#2b1f6b" />
          <Stop offset="1" stopColor="#8a63e8" />
        </LinearGradient>
        <LinearGradient id="moon" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#fff6d8" />
          <Stop offset="1" stopColor="#ffd98a" />
        </LinearGradient>
      </Defs>
      <G clipPath="url(#window)">
        <Rect x={-w / 2} y={-h / 2} width={w} height={h} fill="url(#sky)" />
        <G transform={`scale(${h / 120})`}>
          <Circle cx={2} cy={-14} r={38} fill="#ffffff" opacity={0.07} />
          <Circle cx={2} cy={-14} r={54} fill="#ffffff" opacity={0.05} />
          <Path transform="translate(0 -14)" fill="url(#moon)" d={crescent} />
          <Sparkle x={34} y={-34} r={6} fill="#fff6d8" />
          <Sparkle x={-48} y={-30} r={4.5} fill="#ffffff" />
          {stars.map(([cx, cy, r]) => (
            <Circle key={cx} cx={cx} cy={cy} r={r} fill="#ffffff" />
          ))}
          <Path
            fill="#ffffff"
            opacity={0.22}
            d="M-110 70V34a20 20 0 0 1 32-8a26 26 0 0 1 46 6a18 18 0 0 1 28 10a24 24 0 0 1 42-6a22 22 0 0 1 38-6a20 20 0 0 1 34 12V70Z"
          />
          <Path
            fill="#ffffff"
            opacity={0.4}
            d="M-110 70V50a18 18 0 0 1 26-4a22 22 0 0 1 38 4a20 20 0 0 1 32 0a24 24 0 0 1 44-2a18 18 0 0 1 30 0a22 22 0 0 1 50 10V70Z"
          />
        </G>
      </G>
    </>
  );
}

export function WelcomeArt() {
  const { series } = useTheme();
  const paper = usePaper();
  return (
    <Art glow="biologicalAge">
      <Part at={[78, 98]} tilt={-10}>
        <Night w={92} h={104} r={20} />
      </Part>
      <Part at={[242, 98]} tilt={10}>
        <Sheet w={92} h={104} r={20} />
        <G transform="translate(-30 -36)">
          <Squares
            rows={[
              [1, 3, 2],
              [2, 1, 3],
              [3, 3, 0],
              [2, 3, 3],
            ]}
            size={16}
            gap={5}
          />
        </G>
      </Part>
      <Part at={[160, 96]}>
        <Sheet w={124} h={152} r={24} />
        <G transform="translate(0 -20)">
          <Ring r={40} width={10} share={76} series="activityScore" />
          <Ring r={27} width={10} share={60} series="recovery" />
          <Path transform="scale(0.56)" fill={series.mood} d={heart} />
        </G>
        <Words x={-42} y={38} w={84} h={7} />
        <Words x={-42} y={52} w={52} h={7} />
      </Part>
      <Part at={[222, 162]}>
        <Circle {...paper} r={23} />
        <Circle r={19} fill={series.mood} />
        <Path stroke="#ffffff" d="M-6-4v1M6-4v1M-8 4.5q8 8 16 0" />
      </Part>
    </Art>
  );
}
export function HealthArt() {
  const { series } = useTheme();
  const paper = usePaper();
  return (
    <Art glow="mood">
      <Part at={[160, 98]}>
        <Circle {...paper} r={84} />
        <Ring r={70} width={12} share={74} series="activityScore" />
        <Ring r={54} width={12} share={62} series="recovery" />
        <G transform="translate(0 2) scale(1.32)">
          <Path fill={series.mood} d={heart} />
          <Path
            stroke="#ffffff"
            strokeWidth={2.4}
            d="M-19-1h9l4-8 6 17 5-12 3 3h11"
          />
          <Path
            stroke="#ffffff"
            strokeWidth={2.6}
            opacity={0.55}
            d="M-19-11a7 7 0 0 1 6-6"
          />
        </G>
      </Part>
      <Part at={[62, 132]} tilt={-6}>
        <Sheet w={84} h={56} />
        <Bars
          x={-31}
          y={18}
          width={7}
          gap={4}
          bars={[14, 24, 18, 32, 22, 36].map((h) => ["activityScore", h])}
        />
      </Part>
      <Part at={[258, 64]} tilt={6}>
        <Sheet w={84} h={56} />
        <Path
          fill={faded(series.sleepScore, 0.18)}
          d="M-31 20V8Q-24-6-15 0T2-4T17-12Q24-16 31-10V20Z"
        />
        <Path
          stroke={series.sleepScore}
          d="M-31 8Q-24-6-15 0T2-4T17-12Q24-16 31-10"
        />
      </Part>
    </Art>
  );
}
export function SleepArt() {
  return (
    <Art glow="sleepScore">
      <Part at={[160, 86]}>
        <Night w={212} h={140} r={28} />
      </Part>
      <Part at={[160, 158]}>
        <Sheet w={168} h={64} r={18} />
        <Bars
          x={-68}
          y={20}
          width={9}
          gap={4.7}
          bars={[
            ["lightMinutes", 16],
            ["deepMinutes", 36],
            ["deepMinutes", 40],
            ["lightMinutes", 20],
            ["remMinutes", 28],
            ["lightMinutes", 16],
            ["deepMinutes", 32],
            ["remMinutes", 26],
            ["lightMinutes", 18],
            ["remMinutes", 30],
          ]}
        />
      </Part>
    </Art>
  );
}
