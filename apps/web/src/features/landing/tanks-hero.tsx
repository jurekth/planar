import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import type { ItemColor } from "@newfront/domain";
import {
  BookIcon,
  DumbbellIcon,
  LearningIcon,
  MealsIcon,
  SleepIcon,
  StepsIcon,
} from "@newfront/ui/components/icons";
import { time, whole, type Format } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { doneToday, sampleNight, sampleYear } from "./sample";
import { fitCanvas, readColors, useSize } from "./stage";
import { still } from "./still";
import "./concept.css";
import "./tanks-hero.css";

type Tank = {
  label: string;
  icon: typeof SleepIcon;
  color: ItemColor;
  value: number;
  goal: number;
  /** What one press pours in. */
  pour: number;
  format: Format;
};
const tanksOf = (today: string): Tank[] => {
  const { steps } = sampleYear(today).at(-1)!;
  return [
    {
      label: "Sleep",
      icon: SleepIcon,
      color: "purple",
      value: sampleNight(today).asleep,
      goal: 480,
      pour: 30,
      format: time,
    },
    {
      label: "Steps",
      icon: StepsIcon,
      color: "yellow",
      value: steps,
      goal: 10000,
      pour: 1000,
      format: whole(),
    },
    {
      label: "Food",
      icon: MealsIcon,
      color: "pink",
      value: 1340,
      goal: 2200,
      pour: 250,
      format: whole(" kcal"),
    },
    {
      label: "Workouts",
      icon: DumbbellIcon,
      color: "orange",
      value: doneToday.training,
      goal: 90,
      pour: 10,
      format: time,
    },
    {
      label: "Learning",
      icon: LearningIcon,
      color: "teal",
      value: doneToday.learning,
      goal: 60,
      pour: 5,
      format: time,
    },
    {
      label: "Reading",
      icon: BookIcon,
      color: "blue",
      value: doneToday.reading,
      goal: 45,
      pour: 5,
      format: time,
    },
  ];
};

/** Points along each surface, joined as springs that pass a push on. */
const points = 28;
type Liquid = {
  level: number;
  heights: Float32Array;
  speeds: Float32Array;
};
/** An empty tank still holds enough to write on, and a full one leaves room for waves. */
const empty = 0.25;
const full = 0.87;

/** Goals as tanks of liquid, to stir and to top up. */
export function TanksHero({ today, children }: HeroProps) {
  const [tanks, setTanks] = useState(() => tanksOf(today));
  const stage = useRef<HTMLCanvasElement>(null);
  const size = useSize(stage);
  const liquids = useRef<Liquid[]>(
    tanks.map(() => ({
      level: 0,
      heights: new Float32Array(points),
      speeds: new Float32Array(points),
    })),
  );
  const wake = useRef(() => {});
  const across = size.width < 760 ? 3 : 6;
  const down = tanks.length / across;

  useLayoutEffect(() => {
    if (!size.width) return;
    const context = fitCanvas(stage.current!, size);
    const colors = readColors(stage.current!);
    const [wide, high] = [size.width / across, size.height / down];
    function draw() {
      context.clearRect(0, 0, size.width, size.height);
      tanks.forEach(({ color }, i) => {
        const { level, heights } = liquids.current[i]!;
        const left = (i % across) * wide;
        const floor = (Math.floor(i / across) + 1) * high;
        const top = floor - (empty + level * (full - empty)) * high;
        const at = (point: number) =>
          [
            left + (point / (points - 1)) * wide,
            top + heights[point]!,
          ] as const;
        context.beginPath();
        context.moveTo(left, floor);
        context.lineTo(...at(0));
        for (let point = 1; point < points; point++) {
          const [x, y] = at(point - 1);
          const [toX, toY] = at(point);
          context.quadraticCurveTo(x, y, (x + toX) / 2, (y + toY) / 2);
        }
        context.lineTo(...at(points - 1));
        context.lineTo(left + wide + 0.5, floor);
        context.fillStyle = colors[color];
        context.fill();
      });
    }
    if (still()) {
      tanks.forEach(({ value, goal }, i) => {
        liquids.current[i]!.level = Math.min(1, value / goal);
      });
      draw();
      return;
    }
    let frame = 0;
    let calm = 0;
    let last = 0;
    /** One sixtieth of a second, whatever the screen's own rate. */
    function advance() {
      let moved = false;
      liquids.current.forEach((liquid, i) => {
        const { heights, speeds } = liquid;
        const { value, goal } = tanks[i]!;
        const left = Math.min(1, value / goal) - liquid.level;
        const rise = left * 0.035;
        liquid.level += rise;
        // Liquid that pours in from above hits one side first.
        if (rise > 0.0008)
          speeds[3 + ((i * 7) % (points - 6))]! += rise * high * 0.3;
        for (let round = 0; round < 3; round++) {
          for (let p = 0; p < points; p++) {
            const before = heights[Math.max(0, p - 1)]!;
            const after = heights[Math.min(points - 1, p + 1)]!;
            speeds[p]! +=
              (before + after - 2 * heights[p]!) * 0.16 - heights[p]! * 0.004;
            speeds[p]! *= 0.988;
          }
          for (let p = 0; p < points; p++) heights[p]! += speeds[p]! * 0.6;
        }
        moved ||=
          Math.abs(left) > 0.0005 || heights.some((h) => Math.abs(h) > 0.25);
      });
      return moved;
    }
    function step(now: number) {
      const passed = Math.min(100, now - (last || now - 17));
      last = now;
      let moved = false;
      for (let i = 0; i < Math.max(1, Math.round(passed / 16.7)); i++)
        moved = advance();
      draw();
      calm = moved ? 0 : calm + 1;
      frame = calm < 20 ? requestAnimationFrame(step) : 0;
    }
    wake.current = () => {
      calm = 0;
      if (frame) return;
      last = 0;
      frame = requestAnimationFrame(step);
    };
    wake.current();
    return () => cancelAnimationFrame(frame);
  }, [size, tanks, across, down]);

  // A little rain, so the surfaces never lie dead.
  useEffect(() => {
    if (still()) return;
    let next = 0;
    const timer = setInterval(() => {
      push(next % tanks.length, 0.2 + ((next * 0.37) % 0.6), 5);
      next++;
    }, 900);
    return () => clearInterval(timer);
  }, [tanks.length]);

  const last = useRef<number>(undefined);
  function push(tank: number, at: number, force: number) {
    const { speeds } = liquids.current[tank]!;
    const middle = Math.round(at * (points - 1));
    for (
      let p = Math.max(0, middle - 3);
      p <= Math.min(points - 1, middle + 3);
      p++
    )
      speeds[p]! += force * (1 - Math.abs(p - middle) / 4);
    wake.current();
  }
  const stir = (event: PointerEvent, tank: number) => {
    if (still()) return;
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const speed = event.clientY - (last.current ?? event.clientY);
    last.current = event.clientY;
    push(
      tank,
      (event.clientX - left) / width,
      Math.max(-9, Math.min(9, speed * 0.5 + event.movementX * 0.12)),
    );
  };
  return (
    <div className="tanks-hero">
      <div className="landing-claim">
        <h1>How full was your day?</h1>
        <p>
          Set your own goals and watch them fill. Press one to pour some in.
        </p>
        {children}
      </div>
      <div className="tanks">
        <canvas ref={stage} aria-hidden="true" />
        {tanks.map(
          ({ label, icon: Icon, color, value, goal, pour, format }, i) => (
            <button
              key={label}
              type="button"
              data-color={color}
              data-solid=""
              onPointerMove={(event) => stir(event, i)}
              onPointerLeave={() => (last.current = undefined)}
              onClick={() =>
                setTanks(
                  tanks.with(i, {
                    ...tanks[i]!,
                    // A full one is emptied, so it can be filled again.
                    value: value >= goal ? pour : Math.min(goal, value + pour),
                  }),
                )
              }
            >
              <Icon />
              <span>{label}</span>
              <strong>{format(value)}</strong>
              <small>
                {value >= goal ? "Goal reached" : `of ${format(goal)}`}
              </small>
            </button>
          ),
        )}
      </div>
    </div>
  );
}
