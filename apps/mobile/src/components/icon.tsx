import {
  Children,
  Fragment,
  isValidElement,
  type ElementType,
  type ReactElement,
  type ReactNode,
} from "react";
import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";

const shapes: Record<string, ElementType> = {
  g: G,
  path: Path,
  circle: Circle,
  ellipse: Ellipse,
  rect: Rect,
};
type Props = { children?: ReactNode; style?: object };
type Drawn = ReactElement<{ children?: ReactNode }>;

function toNative(node: ReactNode, tone: number): ReactNode {
  return Children.map(node, (child) => {
    if (!isValidElement<Props>(child)) return child;
    const { type, props } = child;
    if (type === Fragment) return toNative(props.children, tone);
    if (typeof type === "function")
      return toNative((type as (props: object) => ReactNode)(props), tone);
    const Shape = shapes[type as string];
    if (!Shape) throw new Error(`Icons can't use <${String(type)}> yet.`);
    const { children, style, ...shape } = props;
    // The set styles only its softly filled areas, with a CSS variable.
    return (
      <Shape {...shape} {...(style && { fillOpacity: tone })}>
        {toNative(children, tone)}
      </Shape>
    );
  });
}

/** An icon of the shared set. */
export type IconSource = (props: { size: number }) => ReactNode;

/** Draws an icon of the shared set, so that both apps have one drawing of each. */
export function Icon({
  of,
  size,
  color,
  tone = 0.16,
}: {
  of: IconSource;
  size: number;
  color: string;
  /** How strong its softly filled area is, if it has one. */
  tone?: number;
}) {
  const { children, ...drawing } = (of({ size }) as Drawn).props;
  return (
    <Svg {...drawing} color={color}>
      {toNative(children, tone)}
    </Svg>
  );
}
