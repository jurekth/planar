import { useRef, useState, type CSSProperties } from "react";
import type { ItemColor } from "@newfront/domain";
import {
  BookIcon,
  ClimbIcon,
  DumbbellIcon,
  LearningIcon,
  MealsIcon,
  MusicIcon,
  PeopleIcon,
  RunIcon,
  SleepIcon,
  SmileIcon,
  StepsIcon,
  YogaIcon,
} from "@newfront/ui/components/icons";
import type { HeroProps } from "./landing-page";
import { still } from "./still";
import "./concept.css";
import "./vending-hero.css";

type Can = {
  name: string;
  price: string;
  icon: typeof SleepIcon;
  color: ItemColor;
};
const cans: Can[] = [
  { name: "Sleep", price: "Bed by 11", icon: SleepIcon, color: "purple" },
  { name: "Walks", price: "8,000 steps", icon: StepsIcon, color: "yellow" },
  { name: "Reading", price: "20m a day", icon: BookIcon, color: "blue" },
  { name: "Friends", price: "Once a week", icon: PeopleIcon, color: "green" },
  { name: "Gym", price: "3 a week", icon: DumbbellIcon, color: "orange" },
  { name: "Calm", price: "10m a day", icon: YogaIcon, color: "teal" },
  { name: "Greens", price: "5 a day", icon: MealsIcon, color: "green" },
  { name: "Running", price: "10 km a week", icon: RunIcon, color: "pink" },
  { name: "Italian", price: "15m a day", icon: LearningIcon, color: "teal" },
  { name: "Piano", price: "30m a day", icon: MusicIcon, color: "purple" },
  { name: "Climbing", price: "Tuesdays", icon: ClimbIcon, color: "orange" },
  { name: "Laughs", price: "Free", icon: SmileIcon, color: "yellow" },
];
const codeOf = (index: number) =>
  `${"ABC"[Math.floor(index / 4)]}${(index % 4) + 1}`;
/** The tray holds this many before the first rolls away. */
const room = 4;

function Body({ can: { icon: Icon, color } }: { can: Can }) {
  return (
    <i className="can" data-solid="" data-color={color}>
      <Icon />
    </i>
  );
}

/** Habits to pick like snacks. Each falls into the tray. */
export function VendingHero({ children }: HeroProps) {
  const [picked, setPicked] = useState<{ id: number; index: number }[]>([]);
  /** The slot whose can is on its way down. */
  const [falling, setFalling] = useState<number>();
  const next = useRef(0);
  const land = (index: number) => {
    setFalling(undefined);
    setPicked((picked) =>
      [...picked, { id: next.current++, index }].slice(-room),
    );
  };
  const latest = falling ?? picked.at(-1)?.index;
  return (
    <div className="vending-hero">
      <div className="landing-claim">
        <h1>What would you like more of?</h1>
        <p>
          Pick a habit and Planar keeps count of it. No coins needed, just most
          days of the week.
        </p>
        {children}
      </div>
      <div className="vending">
        <ul>
          {cans.map((can, index) => (
            <li key={can.name}>
              <button
                type="button"
                aria-label={`${can.name}, ${can.price}`}
                disabled={falling !== undefined}
                onClick={() => (still() ? land(index) : setFalling(index))}
              >
                <span className="vending-slot">
                  <Body can={can} />
                  <Body can={can} />
                  <span
                    className="vending-front"
                    data-falling={falling === index ? "" : undefined}
                    style={{ "--row": Math.floor(index / 4) } as CSSProperties}
                    onAnimationEnd={() => {
                      if (falling === index) land(index);
                    }}
                  >
                    <Body can={can} />
                  </span>
                </span>
                <span className="vending-label">
                  <b>{codeOf(index)}</b>
                  {can.name}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="vending-foot">
          <output>
            {latest === undefined ? (
              <>
                <b>Ready</b>Make a choice
              </>
            ) : (
              <>
                <b>
                  {codeOf(latest)} {cans[latest]!.name}
                </b>
                {cans[latest]!.price}
              </>
            )}
          </output>
          <div className="vending-tray" aria-hidden="true">
            {picked.map(({ id, index }) => (
              <span
                key={id}
                style={{ "--lean": (id * 47) % 24 } as CSSProperties}
              >
                <Body can={cans[index]!} />
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
