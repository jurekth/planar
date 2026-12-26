import { energyArcs } from "@newfront/data/nutrition";
import { Circle, G, Path } from "react-native-svg";
import { Arc } from "../../components/figures";
import { useTheme } from "../../lib/theme";
import { Art, Part, usePaper } from "../../components/illustrations";

const plate = energyArcs({ protein: 40, carbs: 50, fat: 14 }, 540);
const leaves = [
  [-30, -20, -50],
  [-14, -34, -12],
  [-36, 2, -96],
] as const;
const tomatoes = [
  [28, 28, 14],
  [46, 10, 10],
] as const;

/** A plate between its fork and knife, with the energy ring around the food. */
export function MealsArt() {
  const { series, handle, control } = useTheme();
  const paper = usePaper();
  return (
    <Art glow="energy">
      <Part at={[60, 100]}>
        <Path
          fill={handle}
          d="M-4 62V4C-13 1-15-6-15-14V-50a2.5 2.5 0 0 1 5 0v28h3.5v-28a2.5 2.5 0 0 1 5 0v28H2v-28a2.5 2.5 0 0 1 5 0v36C7-6 13 1 4 4V62a4 4 0 0 1-8 0Z"
          transform="translate(4 0)"
        />
      </Part>
      <Part at={[260, 100]}>
        <Path
          fill={handle}
          d="M-5 62V-52C8-50 13-26 11 2Q10 9 3 9V62a4 4 0 0 1-8 0Z"
        />
      </Part>
      <Part at={[160, 100]}>
        <Circle {...paper} r={84} />
        {plate.map(({ id, start, length }) => (
          <Arc
            key={id}
            series={id}
            radius={74}
            width={8}
            track={false}
            start={start}
            length={length}
          />
        ))}
        <Circle r={60} fill={control} />
        {leaves.map(([x, y, turn]) => (
          <G key={x} transform={`translate(${x} ${y}) rotate(${turn})`}>
            <Path
              fill={series.inRange}
              d="M0 20C-17 8-15-13 0-23C15-13 17 8 0 20Z"
            />
            <Path
              stroke="#ffffff"
              strokeWidth={1.8}
              opacity={0.55}
              d="M0 13V-13"
            />
          </G>
        ))}
        {/* Avocado */}
        <G transform="translate(22 -20) rotate(28)">
          <Path
            fill="#3f7d3a"
            d="M0-33C10-33 12-18 17-8A21 21 0 1 1-17-8C-12-18-10-33 0-33Z"
          />
          <Path
            fill="#dcec9c"
            d="M0-28C7-28 8-15 13-6A16.5 16.5 0 1 1-13-6C-8-15-7-28 0-28Z"
          />
          <Circle cy={4} r={9} fill="#8a5630" />
        </G>
        {/* Egg */}
        <G transform="translate(-14 26)">
          <Path
            fill="#ffffff"
            d="M-24-4C-22-20-6-20 4-18S26-10 25 3S12 20 0 19S-26 12-24-4Z"
          />
          <Circle r={10.5} fill="#ffb52e" />
        </G>
        {tomatoes.map(([x, y, r]) => (
          <G key={x}>
            <Circle cx={x} cy={y} r={r} fill={series.fat} />
            <Circle
              cx={x - r / 3}
              cy={y - r / 3}
              r={r / 4}
              fill="#ffffff"
              opacity={0.5}
            />
          </G>
        ))}
      </Part>
    </Art>
  );
}
