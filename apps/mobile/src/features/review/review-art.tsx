import { Circle, G, Path, Rect } from "react-native-svg";
import { useTheme } from "../../lib/theme";
import { Art } from "../../components/illustrations";

const width = 44;
const ground = 184;
const days = [
  { night: 62, steps: 40 },
  { night: 46, steps: 74 },
  { night: 70, steps: 26 },
  { night: 54, steps: 56 },
  { night: 64, steps: 36 },
];
/** Days as stacks of a night, an arch of steps and a mood. */
export function ReviewArt() {
  const { series } = useTheme();
  return (
    <Art glow="mood">
      {days.map(({ night, steps }, i) => {
        const x = 34 + i * (width + 8);
        const arch = ground - night - 6;
        const top = arch - steps;
        const curve = Math.min(width / 2, steps);
        return (
          <G key={x}>
            <Rect
              fill={series.sleepMinutes}
              x={x}
              y={ground - night}
              width={width}
              height={night}
              rx={width / 2}
            />
            <Path
              fill={series.steps}
              d={`M${x} ${arch}V${top + curve}a${width / 2} ${curve} 0 0 1 ${width} 0V${arch}Z`}
            />
            <Circle
              fill={series.mood}
              cx={x + width / 2}
              cy={top - 6 - width / 2}
              r={width / 2}
            />
          </G>
        );
      })}
    </Art>
  );
}
