import type { CSSProperties } from "react";
import {
  dayShares,
  mostShapes,
  type Length,
  type Picture,
  type Shape,
} from "@newfront/data/review-chapters";
import { shortDay } from "@newfront/data/review-days";

const css = ({ tall, width, gap }: Length) =>
  `calc(${tall} * var(--tall) + ${width} * var(--width) + ${gap} * var(--gap))`;

/**
 * The week as seven days side by side. A day keeps its place and its shapes in
 * every picture, so going to another one reshapes them rather than replacing
 * them. A shape without a part in the picture sinks into the ground, and a day
 * without any makes room for the others.
 */
export function Stage({
  days,
  picture,
  pointed = null,
  onPoint,
}: {
  days: string[];
  picture: Picture;
  /** The day that stands out while the others step back. */
  pointed?: number | null;
  /** Makes the days answer to being pointed at, and to being left. */
  onPoint?: (day: number | null) => void;
}) {
  const Day = onPoint ? "button" : "div";
  const shares = dayShares(picture);
  return (
    <ol className="review-stage" data-picture={picture.id}>
      {days.map((day, i) => (
        <li
          key={day}
          data-aside={pointed !== null && pointed !== i}
          style={{ "--day": i, "--share": shares[i] } as CSSProperties}
        >
          <Day
            {...(onPoint && {
              type: "button",
              onPointerEnter: () => onPoint(i),
              onPointerLeave: () => onPoint(null),
              // A finger leaves before it counts as a press.
              onClick: () => onPoint(i),
              onFocus: () => onPoint(i),
              onBlur: () => onPoint(null),
            })}
          >
            <span className="review-shapes" aria-hidden="true">
              {Array.from({ length: mostShapes }, (_, at) => (
                <Piece
                  key={at}
                  shape={picture.shapes[i]![at]}
                  picture={picture.id}
                  ground={at === 0}
                  turned={(i + at) % 2 === 1}
                />
              ))}
            </span>
            <span>{shortDay(day)}</span>
            <strong key={picture.id}>{picture.labels[i]}</strong>
          </Day>
        </li>
      ))}
    </ol>
  );
}

function Piece({
  shape,
  picture,
  ground,
  turned,
}: {
  shape: Shape | undefined;
  picture: string;
  ground: boolean;
  /** Leaves point the other way on every second one, as along a stem. */
  turned: boolean;
}) {
  if (!shape) return <i data-nothing={ground} />;
  const { series, form, color, height, lift, inside } = shape;
  return (
    <i
      data-series={series}
      data-form={form}
      data-color={color}
      data-turned={turned}
      style={
        {
          "--height": css(height),
          "--lift": lift ? css(lift) : ground ? "0px" : "var(--gap)",
        } as CSSProperties
      }
    >
      {inside && <Inside key={picture} inside={inside} />}
    </i>
  );
}

function Inside({ inside }: { inside: NonNullable<Shape["inside"]> }) {
  if ("more" in inside) return <span>+{inside.more}</span>;
  const { icon: Icon, title } = inside;
  return (
    <span>
      <Icon />
      {title && <b>{title}</b>}
    </span>
  );
}
