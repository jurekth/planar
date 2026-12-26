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
  CalendarIcon,
  ClimbIcon,
  LearningIcon,
  MealsIcon,
  PhoneIcon,
  SleepIcon,
  StepsIcon,
  TodoIcon,
  YogaIcon,
} from "@newfront/ui/components/icons";
import { time } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleNight } from "./sample";
import { useSize } from "./stage";
import { still } from "./still";
import "./concept.css";
import "./gravity-hero.css";

type Piece = {
  title: string;
  minutes: number;
  color: ItemColor;
  icon: typeof SleepIcon;
};
const pieces: Piece[] = [
  { title: "Lunch with Mara", minutes: 75, color: "green", icon: CalendarIcon },
  { title: "Climbing", minutes: 70, color: "orange", icon: ClimbIcon },
  { title: "Learning", minutes: 50, color: "teal", icon: LearningIcon },
  { title: "Dinner", minutes: 50, color: "pink", icon: MealsIcon },
  { title: "Walking", minutes: 62, color: "yellow", icon: StepsIcon },
  { title: "Reading", minutes: 35, color: "blue", icon: BookIcon },
  { title: "Breakfast", minutes: 25, color: "pink", icon: MealsIcon },
  { title: "Stand-up", minutes: 15, color: "blue", icon: CalendarIcon },
  { title: "Meditation", minutes: 10, color: "green", icon: YogaIcon },
  { title: "Call Ana", minutes: 20, color: "yellow", icon: PhoneIcon },
  { title: "Book tickets", minutes: 10, color: "teal", icon: TodoIcon },
  { title: "Water plants", minutes: 8, color: "orange", icon: TodoIcon },
];

type Ball = {
  x: number;
  y: number;
  /** Where it was a step ago, which makes up its speed. */
  fromX: number;
  fromY: number;
  radius: number;
  tilt: number;
  spin: number;
};
/** How much of the stage the balls cover together. */
const filled = 0.42;
const steps = 6;
const pull = 2600 / (60 * steps) ** 2;
/** As far as a ball gets in a step, so that a light one is never shot out of the pile. */
const fastest = 6;
const limit = (speed: number) => Math.max(-fastest, Math.min(fastest, speed));

/** One small step of falling, pushing apart and settling. */
function advance(
  balls: Ball[],
  { width, height }: { width: number; height: number },
  held?: { index: number; x: number; y: number },
) {
  balls.forEach((ball, i) => {
    const speedX = limit(ball.x - ball.fromX) * 0.9993;
    const speedY = limit(ball.y - ball.fromY) * 0.9993;
    ball.fromX = ball.x;
    ball.fromY = ball.y;
    if (held?.index === i) {
      ball.x += (held.x - ball.x) * 0.09;
      ball.y += (held.y - ball.y) * 0.09;
    } else {
      ball.x += speedX;
      ball.y += speedY + pull;
    }
  });
  for (let i = 0; i < balls.length; i++) {
    const a = balls[i]!;
    for (let j = i + 1; j < balls.length; j++) {
      const b = balls[j]!;
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const apart = Math.hypot(dx, dy) || 1;
      const overlap = a.radius + b.radius - apart;
      if (overlap <= 0) continue;
      // The heavier one gives way less.
      const [massA, massB] = [a.radius ** 2, b.radius ** 2];
      const share = massB / (massA + massB);
      const [x, y] = [(dx / apart) * overlap, (dy / apart) * overlap];
      a.x -= x * share;
      a.y -= y * share;
      b.x += x * (1 - share);
      b.y += y * (1 - share);
      // Touching slows both down a little, or the pile would never rest.
      for (const ball of [a, b]) {
        ball.fromX += (ball.x - ball.fromX) * 0.006;
        ball.fromY += (ball.y - ball.fromY) * 0.006;
      }
    }
  }
  for (const ball of balls) {
    const { radius } = ball;
    if (ball.x < radius || ball.x > width - radius) {
      const speed = ball.x - ball.fromX;
      ball.x = Math.max(radius, Math.min(width - radius, ball.x));
      ball.fromX = ball.x + speed * 0.4;
    }
    if (ball.y > height - radius) {
      const speed = ball.y - ball.fromY;
      ball.y = height - radius;
      ball.fromY = ball.y + (speed > pull * 40 ? speed * 0.32 : 0);
      ball.fromX += (ball.x - ball.fromX) * 0.01;
    }
    // It rolls, but its weight lies low, so it always comes to stand upright.
    ball.spin += ((ball.x - ball.fromX) / radius) * 0.012 - ball.tilt * 0.00022;
    ball.spin *= 0.988;
    ball.tilt += ball.spin;
  }
}

/** The parts of one day, as heavy as the time they took, fall into a pile. */
export function GravityHero({ today, children }: HeroProps) {
  const [day] = useState<Piece[]>(() => [
    {
      title: "Sleep",
      minutes: sampleNight(today).asleep,
      color: "purple",
      icon: SleepIcon,
    },
    ...pieces,
  ]);
  const stage = useRef<HTMLUListElement>(null);
  const size = useSize(stage);
  const balls = useRef<Ball[]>([]);
  const held = useRef<{ index: number; x: number; y: number }>(undefined);
  const wake = useRef(() => {});

  const total = day.reduce((sum, { minutes }) => sum + minutes, 0);
  const scale = Math.sqrt(
    (filled * size.width * size.height) / (Math.PI * total),
  );
  const radii = day.map(({ minutes }) =>
    Math.max(24, Math.min(size.width * 0.27, Math.sqrt(minutes) * scale)),
  );
  const sizes = radii.join();

  useLayoutEffect(() => {
    if (!size.width) return;
    const radii = sizes.split(",").map(Number);
    const elements = [...stage.current!.children] as HTMLElement[];
    if (!balls.current.length) {
      radii.forEach((radius, i) => {
        // Sleep lands off the middle, and the others to either side in turn.
        const x = Math.max(
          radius,
          Math.min(
            size.width - radius,
            size.width * (i ? (i * 0.37 + 0.12) % 1 : 0.34),
          ),
        );
        // Each starts just above those it would touch, since overlapping ones burst apart.
        const y = balls.current.reduce((y, other) => {
          const reach = radius + other.radius + 4;
          const across = Math.abs(x - other.x);
          return across < reach
            ? Math.min(y, other.y - Math.sqrt(reach ** 2 - across ** 2))
            : y;
        }, -radius);
        const side = i % 2 ? -1 : 1;
        balls.current.push({
          x,
          y,
          fromX: x + side * 0.2,
          fromY: y,
          radius,
          tilt: side * 0.5,
          spin: 0,
        });
      });
    } else balls.current.forEach((ball, i) => (ball.radius = radii[i]!));

    const place = () =>
      balls.current.forEach(({ x, y, radius, tilt }, i) => {
        elements[i]!.style.transform =
          `translate(${x - radius}px, ${y - radius}px) rotate(${tilt}rad)`;
      });
    if (still()) {
      for (let i = 0; i < 4000; i++) advance(balls.current, size);
      balls.current.forEach((ball) => (ball.tilt = 0));
      place();
      return;
    }
    let frame = 0;
    let last = 0;
    let calm = 0;
    function step(now: number) {
      const passed = Math.min(40, now - (last || now - 16));
      last = now;
      const before = balls.current.map(({ x, y, tilt }) => [x, y, tilt]);
      for (let i = 0; i < Math.round((passed / 1000) * 60 * steps); i++)
        advance(balls.current, size, held.current);
      place();
      const moved = balls.current.some(
        ({ x, y, tilt }, i) =>
          Math.hypot(x - before[i]![0]!, y - before[i]![1]!) > 0.05 ||
          Math.abs(tilt - before[i]![2]!) > 0.0005,
      );
      calm = moved || held.current ? 0 : calm + 1;
      frame = calm < 30 ? requestAnimationFrame(step) : 0;
    }
    wake.current = () => {
      if (frame) return;
      calm = 0;
      last = 0;
      frame = requestAnimationFrame(step);
    };
    wake.current();
    return () => cancelAnimationFrame(frame);
  }, [size, sizes]);

  // Let go wherever the pointer is released, even outside the page.
  useEffect(() => {
    const release = () => (held.current = undefined);
    addEventListener("pointerup", release);
    addEventListener("pointercancel", release);
    return () => {
      removeEventListener("pointerup", release);
      removeEventListener("pointercancel", release);
    };
  }, []);
  const follow = (event: PointerEvent, index: number) => {
    const { left, top } = stage.current!.getBoundingClientRect();
    held.current = {
      index,
      x: event.clientX - left,
      y: event.clientY - top,
    };
    wake.current();
  };
  return (
    <div className="gravity-hero">
      <div className="landing-claim">
        <h1>What fills your day?</h1>
        <p>One day in Planar. The longer something took, the bigger it is.</p>
        {children}
      </div>
      <ul ref={stage}>
        {day.map(({ title, minutes, color, icon: Icon }, i) => {
          const radius = radii[i]!;
          return (
            <li
              key={title}
              data-solid=""
              data-color={color}
              data-small={radius < 46 ? "" : undefined}
              title={radius < 46 ? `${title}, ${time(minutes)}` : undefined}
              style={{
                width: radius * 2,
                height: radius * 2,
                fontSize: Math.max(12, radius * 0.19),
              }}
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId);
                follow(event, i);
              }}
              onPointerMove={(event) => {
                if (held.current?.index === i) follow(event, i);
              }}
            >
              <Icon />
              <span>{title}</span>
              <strong>{time(minutes)}</strong>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
