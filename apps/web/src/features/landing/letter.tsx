import {
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import type { ItemColor } from "@newfront/domain";
import "./letter.css";

/** What each form measures, in units of which 100 are the height of an o. */
const boxes = { o: "0 0 100 100", l: "0 0 22 100", i: "0 0 28 100" };

/** A drawing that stands in for a letter, sized and set to the type around it.
 * It needs `letters` on the heading, which must also be named, as it reads as nothing. */
export function Letter({
  form,
  color,
  ...props
}: { form: keyof typeof boxes; color: ItemColor } & Omit<
  ComponentProps<"svg">,
  "color"
>) {
  return (
    <svg
      className={`letter-${form}`}
      viewBox={boxes[form]}
      data-color={color}
      {...props}
    />
  );
}
export const Disc = () => <circle cx={50} cy={50} r={50} />;

export const Smile = () => (
  <>
    <Disc />
    <path
      className="letter-line"
      d="M28,58 Q50,80 72,58 M36,36 v4 M64,36 v4"
      pathLength={100}
    />
  </>
);
export const Tick = () => (
  <>
    <Disc />
    <path className="letter-line" d="M29,52 L44,67 L72,36" pathLength={100} />
  </>
);
export const Keyhole = () => (
  <>
    <Disc />
    <path
      className="letter-hole"
      d="M50,24 a15,15 0 0 1 8,27.7 L63,76 H37 L42,51.7 A15,15 0 0 1 50,24Z"
    />
  </>
);
/** A disk without the one that covers it. */
export const Moon = () => (
  <path
    className="letter-moon"
    d="M56,0 A50,50 0 1 0 100,54 A38,38 0 0 1 56,0Z"
  />
);
/** An o or c, open by whatever is missing from a whole. */
export const Ring = ({
  share,
  turn = -90,
}: {
  share: number;
  turn?: number;
}) => (
  <circle
    className="letter-ring"
    cx={50}
    cy={50}
    r={39}
    pathLength={100}
    strokeDasharray={`${Math.min(1, share) * 100} 100`}
    transform={`rotate(${turn} 50 50)`}
  />
);

/** The time, and the hands of a clock in degrees. */
export function useHands() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  const minutes = now.getMinutes() + now.getSeconds() / 60;
  return {
    hour: (now.getHours() % 12) * 30 + minutes / 2,
    minute: minutes * 6,
    text: now.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    }),
  };
}
export const Clock = ({ hour, minute }: { hour: number; minute: number }) => (
  <>
    <Disc />
    <g className="letter-hands">
      <path
        className="letter-line"
        d="M50,50 V28"
        transform={`rotate(${hour} 50 50)`}
      />
      <path
        className="letter-line"
        d="M50,50 V14"
        transform={`rotate(${minute} 50 50)`}
      />
    </g>
  </>
);

/** The heading of a part. Its letters set to work once it is on the screen. */
export function Heading({
  as: Tag = "h2",
  label,
  children,
}: {
  as?: "h1" | "h2";
  /** The heading as it reads, since its drawn letters can't be read out. */
  label: string;
  children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [arrived, setArrived] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry!.isIntersecting) return;
        setArrived(true);
        observer.disconnect();
      },
      { threshold: 0.2 },
    );
    observer.observe(heading.current!);
    return () => observer.disconnect();
  }, []);
  return (
    <Tag
      ref={heading}
      className="letters"
      aria-label={label}
      data-arrived={arrived}
    >
      <span aria-hidden="true">{children}</span>
    </Tag>
  );
}

/** Keeps a word with a drawn letter in one piece. */
export const Word = ({ children }: { children: ReactNode }) => (
  <span className="letters-word">{children}</span>
);
