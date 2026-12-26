import { useState } from "react";
import type { ItemColor } from "@newfront/domain";
import {
  CalendarIcon,
  HabitsIcon,
  HealthIcon,
  MealsIcon,
  PeopleIcon,
  SleepIcon,
  TodoIcon,
  WorkoutsIcon,
} from "@newfront/ui/components/icons";
import { clock, time } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleNight, sampleYear } from "./sample";
import "./concept.css";
import "./metro-hero.css";

type Point = [x: number, y: number];
type Station = { at: Point; name: string; side: "e" | "s" | "w" };
type Line = {
  id: string;
  label: string;
  icon: typeof SleepIcon;
  color: ItemColor;
  path: Point[];
  stations: Station[];
};

/** All lines run side by side through the one station. */
const hub = { x: 900, top: 410, apart: 26 };
const linesOf = (today: string): Line[] => {
  const night = sampleNight(today);
  const { heartRate } = sampleYear(today).at(-1)!;
  return [
    {
      id: "calendar",
      label: "Calendar",
      icon: CalendarIcon,
      color: "blue",
      path: [
        [740, -40],
        [740, 330],
        [820, 410],
        [1040, 410],
        [1150, 300],
        [2000, 300],
      ],
      stations: [
        { at: [740, 110], name: "Stand-up", side: "e" },
        { at: [740, 230], name: "Dentist", side: "e" },
      ],
    },
    {
      id: "people",
      label: "People",
      icon: PeopleIcon,
      color: "yellow",
      path: [
        [-600, 436],
        [1110, 436],
        [1586, -40],
      ],
      stations: [
        { at: [210, 436], name: "Mara’s birthday", side: "s" },
        { at: [470, 436], name: "Call Ana", side: "s" },
      ],
    },
    {
      id: "workouts",
      label: "Workouts",
      icon: WorkoutsIcon,
      color: "orange",
      path: [
        [-600, 580],
        [450, 580],
        [568, 462],
        [1238, 462],
        [1310, 390],
        [1310, -40],
      ],
      stations: [
        { at: [120, 580], name: "Gym", side: "s" },
        { at: [330, 580], name: "Morning run", side: "s" },
      ],
    },
    {
      id: "meals",
      label: "Meals",
      icon: MealsIcon,
      color: "pink",
      path: [
        [-600, 690],
        [440, 690],
        [642, 488],
        [1180, 488],
        [1290, 598],
        [2000, 598],
      ],
      stations: [
        { at: [120, 690], name: "Breakfast", side: "s" },
        { at: [330, 690], name: "Lunch", side: "s" },
        { at: [1355, 598], name: "Dinner", side: "s" },
      ],
    },
    {
      id: "habits",
      label: "Habits",
      icon: HabitsIcon,
      color: "green",
      path: [
        [520, 1000],
        [520, 720],
        [726, 514],
        [1120, 514],
        [1300, 694],
        [2000, 694],
      ],
      stations: [
        { at: [520, 756], name: "Meditation", side: "e" },
        { at: [1355, 694], name: "Reading", side: "s" },
      ],
    },
    {
      id: "sleep",
      label: "Sleep",
      icon: SleepIcon,
      color: "purple",
      path: [
        [690, 1000],
        [690, 690],
        [840, 540],
        [1050, 540],
        [1170, 660],
        [1170, 1000],
      ],
      stations: [
        {
          at: [690, 720],
          name: `Asleep ${clock(night.from)}`,
          side: "e",
        },
        {
          at: [1170, 740],
          name: `Slept ${time(night.asleep)}`,
          side: "e",
        },
      ],
    },
    {
      id: "health",
      label: "Health",
      icon: HealthIcon,
      color: "teal",
      path: [
        [900, 566],
        [960, 566],
        [1030, 636],
        [1030, 1000],
      ],
      stations: [{ at: [1030, 690], name: `${heartRate} bpm`, side: "e" }],
    },
    {
      id: "todo",
      label: "Todo",
      icon: TodoIcon,
      color: "gray",
      path: [
        [900, 592],
        [900, 1000],
      ],
      stations: [{ at: [900, 756], name: "Train tickets", side: "e" }],
    },
  ];
};
/** Where two parts of a life meet. */
const interchanges: (Station & { lines: [string, string] })[] = [
  {
    at: [1246, 300],
    name: "Lunch with Mara",
    side: "w",
    lines: ["calendar", "people"],
  },
  {
    at: [1310, 300],
    name: "Climbing",
    side: "e",
    lines: ["calendar", "workouts"],
  },
  {
    at: [1310, 236],
    name: "Run with Ana",
    side: "w",
    lines: ["people", "workouts"],
  },
];

/** A line with its corners rounded. */
function rounded(points: Point[]) {
  const corner = 34;
  const toward = ([x, y]: Point, [toX, toY]: Point) => {
    const share = Math.min(0.5, corner / (Math.hypot(toX - x, toY - y) || 1));
    return `${x + (toX - x) * share},${y + (toY - y) * share}`;
  };
  return points
    .map((point, i) => {
      const [before, after] = [points[i - 1], points[i + 1]];
      if (!before) return `M${point}`;
      if (!after) return `L${point}`;
      return `L${toward(point, before)}Q${point} ${toward(point, after)}`;
    })
    .join("");
}

function Name({ at: [x, y], name, side, gap }: Station & { gap: number }) {
  const [across, down, anchor] = (
    {
      s: [0, gap + 12, "middle"],
      e: [gap, 5, "start"],
      w: [-gap, 5, "end"],
    } as const
  )[side];
  return (
    <text x={x + across} y={y + down} textAnchor={anchor}>
      {name}
    </text>
  );
}

/** Every part of a life as a line, and Planar as the station they all pass. */
export function MetroHero({ today, children }: HeroProps) {
  const [lines] = useState(() => linesOf(today));
  const [chosen, setChosen] = useState<string>();
  const [pointed, setPointed] = useState<string>();
  const lit = pointed ?? chosen;
  const dim = (...ids: string[]) =>
    lit && !ids.includes(lit) ? "" : undefined;
  return (
    <div className="metro-hero">
      <svg
        viewBox="0 0 1440 840"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        {lines.map(({ id, color, path }) => (
          <g
            key={id}
            data-color={color}
            data-dim={dim(id)}
            onPointerEnter={() => setPointed(id)}
            onPointerLeave={() => setPointed(undefined)}
          >
            <path d={rounded(path)} />
            <path d={rounded(path)} className="train" pathLength={1000} />
          </g>
        ))}
        {lines.flatMap(({ id, color, stations }) =>
          stations.map((station) => (
            <g
              key={station.name}
              className="station"
              data-color={color}
              data-dim={dim(id)}
            >
              <circle cx={station.at[0]} cy={station.at[1]} r={9} />
              <Name {...station} gap={22} />
            </g>
          )),
        )}
        {interchanges.map((station) => (
          <g
            key={station.name}
            className="station"
            data-interchange=""
            data-dim={dim(...station.lines)}
          >
            <circle cx={station.at[0]} cy={station.at[1]} r={13} />
            <Name
              {...station}
              // Beside a level line, so it stands above or below that.
              at={[
                station.at[0],
                station.at[1] + (station.side === "w" ? -20 : 24),
              ]}
              gap={24}
            />
          </g>
        ))}
        <g className="hub">
          <rect
            x={hub.x - 22}
            y={hub.top - 24}
            width={44}
            height={hub.apart * (lines.length - 1) + 48}
            rx={22}
          />
          <text x={hub.x} y={hub.top - 42} textAnchor="middle">
            Planar
          </text>
        </g>
      </svg>
      <div className="landing-claim">
        <h1>Change here for everything</h1>
        <ul>
          {lines.map(({ id, label, color, icon: Icon }) => (
            <li key={id}>
              <button
                type="button"
                data-solid=""
                data-color={color}
                data-dim={dim(id)}
                aria-pressed={chosen === id}
                onClick={() => setChosen(chosen === id ? undefined : id)}
                onPointerEnter={(event) => {
                  if (event.pointerType === "mouse") setPointed(id);
                }}
                onPointerLeave={() => setPointed(undefined)}
              >
                <Icon size={15} />
                {label}
              </button>
            </li>
          ))}
        </ul>
        {children}
      </div>
    </div>
  );
}
