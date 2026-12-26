import { Circle, ClipPath, Defs, G, Path } from "react-native-svg";
import { faded, useTheme } from "../../lib/theme";
import {
  Art,
  Part,
  Sheet,
  Sparkle,
  usePaper,
} from "../../components/illustrations";

const days = [
  [-84, 32],
  [-74, 14],
  [-62, 36],
  [-52, 18],
  [-42, 2],
  [-30, 20],
  [-20, -4],
  [-8, 10],
  [2, -14],
  [14, -2],
  [26, -26],
  [38, -10],
  [50, -34],
  [64, -22],
  [76, -42],
];
/** Days as dots along a line, with a lens over some of them. */
export function InsightsArt() {
  const { series, pressed } = useTheme();
  const paper = usePaper();
  const color = series.biologicalAge;
  return (
    <Art glow="biologicalAge">
      <Part at={[152, 90]}>
        <Sheet w={220} h={136} r={24} />
        {[-32, 0, 32].map((y) => (
          <Path
            key={y}
            stroke={pressed}
            strokeWidth={1.5}
            strokeDasharray={[1, 7]}
            d={`M-90 ${y}h180`}
          />
        ))}
        {days.map(([x, y]) => (
          <Circle key={x} fill={color} opacity={0.5} cx={x} cy={y} r={5} />
        ))}
        <Path stroke={color} d="M-88 34L84-44" />
      </Part>
      <Part at={[212, 112]}>
        <Path stroke="#3a3a44" strokeWidth={13} d="M29 29L52 52" />
        <Path stroke="#6b6b78" strokeWidth={4} d="M31 27L52 48" />
        <Circle {...paper} r={36} />
        <Defs>
          <ClipPath id="lens">
            <Circle r={31} />
          </ClipPath>
        </Defs>
        <G clipPath="url(#lens)">
          <Circle r={31} fill={faded(color, 0.18)} />
          <Path stroke={color} strokeWidth={6} d="M-40 18L40-18" />
          {[
            [-16, -6],
            [4, 14],
            [14, -18],
          ].map(([cx, cy]) => (
            <Circle
              key={cx}
              cx={cx}
              cy={cy}
              r={7.5}
              fill={series.activityScore}
            />
          ))}
          <Path
            stroke="#ffffff"
            strokeWidth={4}
            opacity={0.7}
            d="M-23-10A25 25 0 0 1-10-23"
          />
        </G>
      </Part>
      <Sparkle x={278} y={34} r={11} fill={series.outsideRange} />
      <Sparkle x={296} y={56} r={5.5} fill={series.outsideRange} />
      <Sparkle x={28} y={150} r={7} fill={color} />
    </Art>
  );
}
