import { Circle, G, Path, Rect } from "react-native-svg";
import { useTheme } from "../../lib/theme";
import {
  Art,
  Part,
  Sheet,
  Sparkle,
  Words,
} from "../../components/illustrations";

/** A list on a clipboard. `done` checks every box. */
export function TodoArt({ done }: { done: boolean }) {
  const { series, pressed, handle, popover } = useTheme();
  return (
    <Art glow="inRange">
      <Part at={[152, 102]} tilt={-3}>
        <Rect
          fill={series.biologicalAge}
          x={-66}
          y={-82}
          width={132}
          height={172}
          rx={20}
        />
        <G transform="translate(0 6)">
          <Sheet w={112} h={148} r={12} />
        </G>
        <Rect fill={handle} x={-26} y={-92} width={52} height={24} rx={9} />
        <Circle fill={popover} cy={-82} r={4} />
        {[52, 38, 46, 32].map((width, i) => (
          <G key={width} transform={`translate(-42 ${-50 + i * 32})`}>
            {done || i < 2 ? (
              <>
                <Rect fill={series.inRange} width={21} height={21} rx={7} />
                <Path stroke="#ffffff" d="M5.5 11l3.5 3.5 6.5-7.5" />
              </>
            ) : (
              <Rect
                stroke={pressed}
                strokeWidth={3}
                x={1.5}
                y={1.5}
                width={18}
                height={18}
                rx={6}
              />
            )}
            <Words x={31} y={7} w={width} h={7} />
          </G>
        ))}
      </Part>
      {done ? (
        <>
          <Part at={[218, 156]}>
            <Circle fill={popover} r={26} />
            <Circle fill={series.inRange} r={22} />
            <Path
              stroke="#ffffff"
              strokeWidth={4.4}
              d="M-9.2 0.9l6.6 6.6 11.9-13.6"
            />
          </Part>
          <Sparkle x={246} y={48} r={11} fill={series.outsideRange} />
          <Sparkle x={62} y={68} r={7} fill={series.inRange} />
        </>
      ) : (
        <Part at={[230, 112]} tilt={32}>
          <Path fill="#f3c9a0" d="M-9 44H9L0 66Z" />
          <Path fill="#3a3a44" d="M-3.3 58H3.3L0 66Z" />
          <Rect
            fill={series.outsideRange}
            x={-9}
            y={-46}
            width={18}
            height={91}
          />
          <Rect
            fill="#ffffff"
            opacity={0.3}
            x={-9}
            y={-46}
            width={6}
            height={91}
          />
          <Rect fill={handle} x={-9} y={-54} width={18} height={10} />
          <Path
            fill={series.mood}
            d="M-9-54v-7a7 7 0 0 1 7-7h4a7 7 0 0 1 7 7v7Z"
          />
        </Part>
      )}
    </Art>
  );
}
