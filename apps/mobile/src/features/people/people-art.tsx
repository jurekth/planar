import type { Series } from "@newfront/data/vitals";
import {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  Path,
  Rect,
} from "react-native-svg";
import { faded, useTheme } from "../../lib/theme";
import { Art, Part, usePaper } from "../../components/illustrations";

function Portrait({
  id,
  series,
  shirt = series,
  skin,
  hair,
  behind,
  fringe,
}: {
  id: string;
  /** Of the ground behind the person. */
  series: Series;
  shirt?: Series;
  skin: string;
  hair: string;
  /** Hair behind the head, and in front of it. */
  behind?: string;
  fringe: string;
}) {
  const theme = useTheme();
  return (
    <>
      <Defs>
        <ClipPath id={id}>
          <Circle r={36} />
        </ClipPath>
      </Defs>
      <Circle {...usePaper()} r={41} />
      <G clipPath={`url(#${id})`}>
        <Circle r={36} fill={faded(theme.series[series], 0.18)} />
        {behind && <Path fill={hair} d={behind} />}
        <Path
          fill={theme.series[shirt]}
          d="M-29 44C-29 26-17 20 0 20S29 26 29 44Z"
        />
        <Path fill={skin} d="M-7 8h14v13a7 7 0 0 1-14 0Z" />
        <Path fill="#000000" opacity={0.1} d="M-7 13q7 6 14 0v4q-7 6-14 0Z" />
        <Ellipse cy={-3} rx={14} ry={16} fill={skin} />
        <Path fill={hair} d={fringe} />
        <G fill="#2a2023">
          <Circle cx={-5.5} cy={-1} r={1.7} />
          <Circle cx={5.5} cy={-1} r={1.7} />
        </G>
        <Path stroke="#2a2023" strokeWidth={1.7} d="M-4 5.5q4 3.8 8 0" />
        <G fill={theme.series.mood} opacity={0.35}>
          <Circle cx={-9} cy={3.5} r={2.6} />
          <Circle cx={9} cy={3.5} r={2.6} />
        </G>
      </G>
    </>
  );
}

const confetti = [
  [42, 40, "mood", 20],
  [66, 24, "inRange", -30],
  [100, 34, "outsideRange", 50],
  [222, 30, "sleepScore", 24],
  [254, 40, "mood", -40],
  [282, 58, "recovery", 60],
] as const;

/** Friends around a birthday cake, like the web app's drawing. */
export function PeopleArt() {
  const { series } = useTheme();
  const paper = usePaper();
  return (
    <Art glow="biologicalAge">
      <Part at={[82, 100]} tilt={-4}>
        <Portrait
          id="short"
          series="recovery"
          skin="#c98a5e"
          hair="#2c211f"
          fringe="M-15-3C-19-24-6-26 2-25C14-24 18-15 15-3C13-9 10-12 5-13C-3-12-10-13-15-3Z"
        />
      </Part>
      <Part at={[238, 100]} tilt={4}>
        <Portrait
          id="bun"
          series="outsideRange"
          shirt="activityScore"
          skin="#f2c6a0"
          hair="#b4552d"
          behind="M0-34a9 9 0 1 1-.1 0ZM-17-4a17 19 0 0 1 34 0q0 9-3 12h-28q-3-3-3-12Z"
          fringe="M-14.5-4C-15-19-8-22 0-22S15-19 14.5-4C11-8 8-13 3-15C-3-11-10-9-14.5-4Z"
        />
      </Part>
      <Part at={[160, 70]}>
        <G transform="scale(1.4)">
          <Portrait
            id="long"
            series="biologicalAge"
            skin="#eab58c"
            hair="#4b2e2a"
            behind="M-19 24C-22 4-24-25 0-25S22 4 19 24Z"
            fringe="M-15-1C-17-20-8-23 0-23S17-20 15-1C13-9 7-13-3-16C-7-11-12-8-15-1Z"
          />
        </G>
      </Part>
      <Part at={[160, 166]}>
        <Ellipse {...paper} cy={24} rx={40} ry={6} />
        <Rect
          x={-30}
          y={-6}
          width={60}
          height={30}
          rx={8}
          fill={series.carbs}
        />
        <Path
          fill="#ffffff"
          d="M-30 4V2a9 9 0 0 1 9-9h42a9 9 0 0 1 9 9v2a5 5 0 0 1-10 0a5 5 0 0 1-10 3a5 5 0 0 1-10-2a5 5 0 0 1-10 2a5 5 0 0 1-10-3a5 5 0 0 1-10 0Z"
        />
        {(["glideSports", "outsideRange", "inRange"] as const).map(
          (candle, i) => (
            <G key={candle} transform={`translate(${-14 + i * 14} -7)`}>
              <Path stroke={series[candle]} strokeWidth={4} d="M0 0V-10" />
              <Path fill="#ffb52e" d="M0-25q6 6.5 0 11q-6-4.5 0-11Z" />
            </G>
          ),
        )}
      </Part>
      {confetti.map(([x, y, color, turn]) => (
        <Rect
          key={x}
          fill={series[color]}
          width={10}
          height={5}
          rx={2}
          transform={`translate(${x} ${y}) rotate(${turn})`}
        />
      ))}
    </Art>
  );
}
