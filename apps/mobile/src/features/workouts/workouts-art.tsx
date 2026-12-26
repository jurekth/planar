import { Circle, G, Path, Rect } from "react-native-svg";
import { useTheme } from "../../lib/theme";
import { Art, Bars, Part, Sheet, Words } from "../../components/illustrations";

export function WorkoutsArt() {
  const { series, handle } = useTheme();
  return (
    <Art glow="footSports">
      <Part at={[160, 78]}>
        <Sheet w={192} h={124} r={22} />
        <Words x={-78} y={-46} w={54} h={7} />
        <Bars
          x={-78}
          y={44}
          width={15}
          gap={8.5}
          bars={[
            ["footSports", 46],
            ["powerSports", 30],
            ["neutral", 0],
            ["glideSports", 58],
            ["powerSports", 38],
            ["footSports", 74],
          ]}
        />
      </Part>
      <Part at={[206, 146]} tilt={-18}>
        <Rect fill={handle} x={-34} y={-6} width={68} height={12} rx={4} />
        {[-1, 1].map((side) => (
          <G key={side} transform={`scale(${side} 1)`}>
            <Rect fill={handle} x={54} y={-6} width={10} height={12} rx={4} />
            <Rect
              fill={series.deepMinutes}
              x={43}
              y={-23}
              width={14}
              height={46}
              rx={6}
            />
            <Rect
              fill={series.powerSports}
              x={26}
              y={-34}
              width={18}
              height={68}
              rx={8}
            />
          </G>
        ))}
      </Part>
      <Part at={[74, 146]}>
        <Path fill={series.glideSports} d="M-15-40h13L9-8-6-4Z" />
        <Path fill={series.biologicalAge} d="M15-40H2L-9-8 6-4Z" />
        <Circle cy={10} r={24} fill={series.outsideRange} />
        <Path
          fill="#ffffff"
          d="M0-1l3.4 7 7.6 1-5.5 5.3 1.3 7.6L0 16.3l-6.8 3.6 1.3-7.6L-11 7l7.6-1Z"
        />
      </Part>
    </Art>
  );
}
