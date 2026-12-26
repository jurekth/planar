import { Circle, G, Path, Rect } from "react-native-svg";
import { faded, useTheme } from "../../lib/theme";
import {
  Art,
  Part,
  Sheet,
  usePaper,
  Words,
} from "../../components/illustrations";

const results = [
  ["inRange", 0.45, 46],
  ["inRange", 0.64, 34],
  ["outsideRange", 0.9, 54],
  ["inRange", 0.34, 40],
] as const;

export function ClinicalArt() {
  const { series, handle } = useTheme();
  const paper = usePaper();
  return (
    <Art glow="inRange">
      <Part at={[182, 98]} tilt={3}>
        <Sheet w={140} h={168} r={22} />
        {results.map(([name, at, width], i) => (
          <G key={i} transform={`translate(-50 ${-62 + i * 36})`}>
            <Words x={0} y={0} w={width} />
            <Path
              stroke={faded(series[name], 0.18)}
              strokeWidth={8}
              d="M4 18h92"
            />
            <Circle {...paper} cx={4 + 92 * at} cy={18} r={9} />
            <Circle fill={series[name]} cx={4 + 92 * at} cy={18} r={6.5} />
          </G>
        ))}
      </Part>
      <Part at={[88, 98]} tilt={14}>
        <Path {...paper} d="M-18-62h36V56a18 18 0 0 1-36 0Z" />
        <Path
          fill={series.mood}
          d="M-13-14q6.5-5 13 0t13 0V56a13 13 0 0 1-26 0Z"
        />
        <G fill="#ffffff">
          <Circle cx={4} cy={10} r={3} opacity={0.5} />
          <Circle cx={-3} cy={28} r={2.2} opacity={0.5} />
          <Circle cx={5} cy={42} r={1.8} opacity={0.5} />
          <Rect x={-10} y={-6} width={4} height={50} rx={2} opacity={0.4} />
        </G>
        {[-40, -28].map((y) => (
          <Path key={y} stroke={handle} strokeWidth={2.5} d={`M6 ${y}h8`} />
        ))}
        <Rect
          fill={series.biologicalAge}
          x={-23}
          y={-76}
          width={46}
          height={20}
          rx={7}
        />
      </Part>
      <Part at={[254, 158]}>
        <Circle {...paper} r={21} />
        <Circle r={17} fill={series.inRange} />
        <Path stroke="#ffffff" d="M-7 0.7l5 5 9-10.5" />
      </Part>
    </Art>
  );
}
