import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import type { ItemColor } from "@newfront/domain";
import { clock, time, whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleNight, sampleYear } from "./sample";
import { useSize } from "./stage";
import { still } from "./still";
import "./concept.css";
import "./line-hero.css";

/** The line runs along this height and leaves it for every part of the day. */
const ground = 300;
const breadth = 1440;
const parts: {
  color: ItemColor;
  /** From where to where it is drawn, and how it gets back to the ground. */
  from: number;
  to: number;
  path: string;
}[] = [
  {
    // Breathing in and out.
    color: "purple",
    from: 70,
    to: 270,
    path: "c14,0 18,-70 34,-70 s18,140 34,140 s18,-140 34,-140 s18,140 34,140 s18,-140 34,-140 s16,70 30,70",
  },
  {
    // Once around the clock.
    color: "yellow",
    from: 330,
    to: 450,
    path: "h60 a78,78 0 1 0 -0.1,0 h60",
  },
  {
    // Up the stairs and down in one go.
    color: "blue",
    from: 510,
    to: 690,
    path: "v-44 h34 v-44 h34 v-44 h34 v-44 h22 c30,0 26,176 56,176",
  },
  {
    // A heart, from its tip and back to it.
    color: "pink",
    from: 740,
    to: 900,
    path: "h80 c-50,-44 -92,-78 -92,-122 a46,46 0 0 1 92,-14 a46,46 0 0 1 92,14 c0,44 -42,78 -92,122 h80",
  },
  {
    // Over two summits.
    color: "orange",
    from: 950,
    to: 1160,
    path: "l66,-126 l34,58 l46,-108 l64,176",
  },
  {
    color: "green",
    from: 1210,
    to: 1360,
    path: "h20 l38,42 l78,-150 v108 h14",
  },
];
const path = [
  `M-20,${ground}`,
  ...parts.map(({ from, path }) => `L${from},${ground} ${path}`),
  `L${breadth + 20},${ground}`,
].join(" ");

function namesOf(today: string) {
  const night = sampleNight(today);
  const day = sampleYear(today).at(-1)!;
  return [
    `Slept ${time(night.asleep)}`,
    `Up at ${clock(night.from + night.length)}`,
    whole(" steps")(day.steps),
    whole(" bpm at rest")(day.heartRate),
    "Climbed for 1h 10m",
    "All todos done",
  ];
}

/** One line, which draws everything a day held. */
export function LineHero({ today, children }: HeroProps) {
  const [names] = useState(() => namesOf(today));
  const line = useRef<SVGPathElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const { width } = useSize(stage);
  /** How far it first reaches every tenth unit across. It turns back in between. */
  const reach = useRef<number[]>([]);
  const [length, setLength] = useState(0);
  const [drawn, setDrawn] = useState(0);
  const [target, setTarget] = useState(breadth);
  useLayoutEffect(() => {
    const path = line.current!;
    const total = path.getTotalLength();
    const found: number[] = [];
    for (let at = 0; at <= total; at += 3) {
      const slot = Math.floor(path.getPointAtLength(at).x / 10);
      for (let i = found.length; i <= slot; i++) found.push(at);
    }
    reach.current = found;
    setLength(total);
    if (still()) setDrawn(total);
  }, []);
  const shown = useRef(0);
  useEffect(() => {
    if (!length || still()) return;
    const aim =
      target >= breadth
        ? length
        : (reach.current[Math.max(0, Math.floor(target / 10))] ?? length);
    let frame = 0;
    let last = performance.now();
    function step(now: number) {
      const passed = Math.min(50, now - last);
      last = now;
      const left = aim - shown.current;
      // Steady like a hand, and quicker when it has to catch up with the pointer.
      const speed = target >= breadth ? 0.95 : 4;
      const most = passed * speed;
      shown.current += Math.max(-most, Math.min(most, left));
      setDrawn(shown.current);
      if (shown.current !== aim) frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [length, target]);

  const tip =
    length && line.current
      ? line.current.getPointAtLength(drawn)
      : { x: 0, y: ground };
  // Where the whole line doesn't fit, the view follows its tip.
  const scale = Math.max(width, 1000) / breadth;
  const shift = Math.min(
    0,
    Math.max(width - breadth * scale, width * 0.6 - tip.x * scale),
  );
  const point = (event: PointerEvent<SVGSVGElement>) => {
    const { left } = event.currentTarget.getBoundingClientRect();
    setTarget((event.clientX - left) / scale);
  };
  return (
    <div className="line-hero">
      <div className="landing-claim">
        <h1>Your day in one line</h1>
        <p>Planar draws every part of it, from waking up to lights out.</p>
        {children}
      </div>
      <div ref={stage}>
        <svg
          viewBox={`0 0 ${breadth} 400`}
          style={{ width: breadth * scale, translate: `${shift}px 0` }}
          onPointerMove={(event) => {
            if (event.pointerType === "mouse") point(event);
          }}
          onPointerLeave={() => setTarget(breadth)}
        >
          <defs>
            <linearGradient
              id="line-colors"
              gradientUnits="userSpaceOnUse"
              x1={0}
              x2={breadth}
            >
              {parts.flatMap(({ color, from, to }) =>
                [from - 24, to + 24].map((x) => (
                  <stop
                    key={x}
                    offset={x / breadth}
                    data-color={color}
                    stopColor="var(--hue)"
                  />
                )),
              )}
            </linearGradient>
          </defs>
          <rect width={breadth} height={400} fill="transparent" />
          <path d={path} />
          <path
            ref={line}
            d={path}
            stroke="url(#line-colors)"
            strokeDasharray={`${drawn} ${length + 100}`}
          />
          {length > 0 && drawn < length && (
            <circle cx={tip.x} cy={tip.y} r={15} />
          )}
          {parts.map(({ from, to }, i) => (
            <text
              key={from}
              x={(from + to) / 2}
              y={ground + (i === 0 ? 104 : 84)}
              data-drawn={
                length && drawn >= (reach.current[Math.floor(to / 10)] ?? 0)
                  ? ""
                  : undefined
              }
            >
              {names[i]}
            </text>
          ))}
        </svg>
      </div>
    </div>
  );
}
