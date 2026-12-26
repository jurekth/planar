import type { CSSProperties, ReactNode } from "react";
import "./illustrations.css";

/** The measures whose colors the drawings use, as `data-series` names them. */
const painted = [
  "recovery",
  "activityScore",
  "sleepScore",
  "deepMinutes",
  "remMinutes",
  "lightMinutes",
  "biologicalAge",
  "mood",
  "energy",
  "protein",
  "carbs",
  "fat",
  "footSports",
  "glideSports",
  "powerSports",
  "inRange",
  "outsideRange",
] as const;
type Series = (typeof painted)[number];
/** A measure's color, lit from above. A straight line has no height to shade, so it needs a plain color. */
const paint = (series: Series) => `url(#art-${series})`;

/**
 * Each drawing previews what its screen shows once there is data. They are decoration:
 * the text beside them says the same.
 */
function Art({ glow, children }: { glow: Series; children: ReactNode }) {
  return (
    <svg className="art" width="320" viewBox="0 0 320 200" aria-hidden="true">
      <defs>
        {painted.map((series) => (
          <linearGradient
            key={series}
            id={"art-" + series}
            className="art-paint"
            data-series={series}
            x1="0"
            y1="0"
            x2="0"
            y2="1"
          >
            <stop />
            <stop offset="1" />
          </linearGradient>
        ))}
        <radialGradient id={"art-glow-" + glow} data-series={glow}>
          <stop className="art-glow" stopOpacity=".3" />
          <stop className="art-glow" offset=".55" stopOpacity=".13" />
          <stop className="art-glow" offset="1" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse
        cx="160"
        cy="102"
        rx="158"
        ry="98"
        fill={`url(#art-glow-${glow})`}
      />
      {children}
    </svg>
  );
}
/** A piece that arrives by itself, in the given order. */
function Part({
  order = 0,
  at,
  tilt = 0,
  children,
}: {
  order?: number;
  /** Where its origin goes. */
  at?: [number, number];
  tilt?: number;
  children: ReactNode;
}) {
  return (
    <g className="art-part" style={{ "--part": order } as CSSProperties}>
      <g
        transform={at && `translate(${at[0]} ${at[1]}) rotate(${tilt})`}
        className="art-raised"
      >
        {children}
      </g>
    </g>
  );
}
/** A sheet of paper centred on the origin. */
function Sheet({ w, h, r = 16 }: { w: number; h: number; r?: number }) {
  return (
    <rect
      className="art-paper"
      x={-w / 2}
      y={-h / 2}
      width={w}
      height={h}
      rx={r}
    />
  );
}
/** A line of text. */
function Words({
  x,
  y,
  w,
  h = 6,
}: {
  x: number;
  y: number;
  w: number;
  h?: number;
}) {
  return (
    <rect className="art-mute" x={x} y={y} width={w} height={h} rx={h / 2} />
  );
}
function Sparkle({
  x,
  y,
  r = 7,
  fill,
}: {
  x: number;
  y: number;
  r?: number;
  fill: string;
}) {
  const k = r * 0.2;
  return (
    <path
      fill={fill}
      d={`M${x} ${y - r}Q${x + k} ${y - k} ${x + r} ${y}Q${x + k} ${y + k} ${x} ${y + r}Q${x - k} ${y + k} ${x - r} ${y}Q${x - k} ${y - k} ${x} ${y - r}Z`}
    />
  );
}
/** A ring around the origin, filled for a share of its circle. */
function Ring({
  r,
  width,
  from = 0,
  share,
  series,
  track = true,
}: {
  r: number;
  width: number;
  from?: number;
  share: number;
  series: Series;
  track?: boolean;
}) {
  return (
    <g data-series={series} strokeWidth={width}>
      {track && <circle className="art-track" r={r} />}
      <circle
        style={{ stroke: "var(--series)" }}
        r={r}
        pathLength={100}
        strokeDasharray={`${share} 100`}
        transform={`rotate(${from * 3.6 - 90})`}
      />
    </g>
  );
}
/** Bars that stand on `y`, each with its color and height. */
function Bars({
  bars,
  x,
  y,
  width,
  gap,
}: {
  bars: readonly (readonly [Series, number] | null)[];
  x: number;
  y: number;
  width: number;
  gap: number;
}) {
  return bars.map((bar, i) => {
    const height = bar?.[1] ?? width / 2;
    return (
      <rect
        key={i}
        className={bar ? undefined : "art-mute"}
        fill={bar ? paint(bar[0]) : undefined}
        x={x + i * (width + gap)}
        y={y - height}
        width={width}
        height={height}
        rx={bar ? Math.min(width / 2.4, 5) : width / 4}
      />
    );
  });
}
/** Rows of day squares, shaded from 0 for blank to 3. */
function Squares({
  rows,
  size,
  gap,
}: {
  rows: number[][];
  size: number;
  gap: number;
}) {
  return rows.map((row, y) =>
    row.map((shade, x) => (
      <rect
        key={x + "." + y}
        className={shade ? undefined : "art-mute"}
        fill={shade ? paint("inRange") : undefined}
        opacity={[1, 0.3, 0.6, 1][shade]}
        x={x * (size + gap)}
        y={y * (size + gap)}
        width={size}
        height={size}
        rx={size * 0.32}
      />
    )),
  );
}
const heart =
  "M0 21C-17 9-25 1-25-10A13 13 0 0 1 0-15.5A13 13 0 0 1 25-10C25 1 17 9 0 21Z";
const crescent = "M6-22A23 23 0 1 0 22 11A19 19 0 0 1 6-22Z";
function Tick({ r }: { r: number }) {
  return (
    <>
      <circle r={r + 4} className="art-paper" />
      <circle r={r} fill={paint("inRange")} />
      <path
        className="art-white"
        strokeWidth={r / 5}
        d={`M${-r * 0.42} ${r * 0.04}l${r * 0.3} ${r * 0.3} ${r * 0.54}-${r * 0.62}`}
      />
    </>
  );
}
/** A night sky around the origin, with the moon and stars. */
function Night({ w, h, r }: { w: number; h: number; r: number }) {
  const id = `art-night-${w}`;
  return (
    <>
      <clipPath id={id}>
        <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={r} />
      </clipPath>
      <linearGradient id="art-sky" x1="0" y1="0" x2="0" y2="1">
        <stop style={{ stopColor: "#2b1f6b" }} />
        <stop offset="1" style={{ stopColor: "#8a63e8" }} />
      </linearGradient>
      <linearGradient id="art-moon" x1="0" y1="0" x2="0" y2="1">
        <stop style={{ stopColor: "#fff6d8" }} />
        <stop offset="1" style={{ stopColor: "#ffd98a" }} />
      </linearGradient>
      <g clipPath={`url(#${id})`}>
        <rect x={-w / 2} y={-h / 2} width={w} height={h} fill="url(#art-sky)" />
        <g transform={`scale(${h / 120})`}>
          <circle cx="2" cy="-14" r="38" fill="#ffffff" opacity=".07" />
          <circle cx="2" cy="-14" r="54" fill="#ffffff" opacity=".05" />
          <path
            transform="translate(0 -14)"
            fill="url(#art-moon)"
            d={crescent}
          />
          <Sparkle x={34} y={-34} r={6} fill="#fff6d8" />
          <Sparkle x={-48} y={-30} r={4.5} fill="#ffffff" />
          {[
            [-70, -8, 1.6],
            [-60, -46, 1.2],
            [62, -10, 1.8],
            [76, -40, 1.3],
            [-34, 6, 1.2],
            [50, 14, 1.2],
          ].map(([cx, cy, r]) => (
            <circle key={cx} cx={cx} cy={cy} r={r} fill="#ffffff" />
          ))}
          <path
            fill="#ffffff"
            opacity=".22"
            d="M-110 70V34a20 20 0 0 1 32-8a26 26 0 0 1 46 6a18 18 0 0 1 28 10a24 24 0 0 1 42-6a22 22 0 0 1 38-6a20 20 0 0 1 34 12V70Z"
          />
          <path
            fill="#ffffff"
            opacity=".4"
            d="M-110 70V50a18 18 0 0 1 26-4a22 22 0 0 1 38 4a20 20 0 0 1 32 0a24 24 0 0 1 44-2a18 18 0 0 1 30 0a22 22 0 0 1 50 10V70Z"
          />
        </g>
      </g>
    </>
  );
}

export function WelcomeArt() {
  return (
    <Art glow="biologicalAge">
      <Part order={1} at={[78, 98]} tilt={-10}>
        <Night w={92} h={104} r={20} />
      </Part>
      <Part order={1} at={[242, 98]} tilt={10}>
        <Sheet w={92} h={104} r={20} />
        <g transform="translate(-30 -36)">
          <Squares
            rows={[
              [1, 3, 2],
              [2, 1, 3],
              [3, 3, 0],
              [2, 3, 3],
            ]}
            size={16}
            gap={5}
          />
        </g>
      </Part>
      <Part order={2} at={[160, 96]}>
        <Sheet w={124} h={152} r={24} />
        <g transform="translate(0 -20)">
          <Ring r={40} width={10} share={76} series="activityScore" />
          <Ring r={27} width={10} share={60} series="recovery" />
          <path transform="scale(.56)" fill={paint("mood")} d={heart} />
        </g>
        <Words x={-42} y={38} w={84} h={7} />
        <Words x={-42} y={52} w={52} h={7} />
      </Part>
      <Part order={3} at={[222, 162]}>
        <circle r="23" className="art-paper" />
        <circle r="19" fill={paint("mood")} />
        <path className="art-white" d="M-6-4v1M6-4v1M-8 4.5q8 8 16 0" />
      </Part>
      <Part order={3} at={[98, 158]}>
        <Tick r={14} />
      </Part>
      <Sparkle x={48} y={28} r={8} fill={paint("biologicalAge")} />
      <Sparkle x={278} y={26} r={6} fill={paint("sleepScore")} />
    </Art>
  );
}

export function HealthArt() {
  return (
    <Art glow="mood">
      <Part order={1} at={[160, 98]}>
        <circle r="84" className="art-paper" />
        <Ring r={70} width={12} share={74} series="activityScore" />
        <Ring r={54} width={12} share={62} series="recovery" />
        <g transform="translate(0 2) scale(1.32)">
          <path fill={paint("mood")} d={heart} />
          <path
            stroke="#ffffff"
            strokeWidth="2.4"
            d="M-19-1h9l4-8 6 17 5-12 3 3h11"
          />
          <path
            stroke="#ffffff"
            strokeWidth="2.6"
            opacity=".55"
            d="M-19-11a7 7 0 0 1 6-6"
          />
        </g>
      </Part>
      <Part order={2} at={[62, 132]} tilt={-6}>
        <Sheet w={84} h={56} />
        <Bars
          x={-31}
          y={18}
          width={7}
          gap={4}
          bars={[14, 24, 18, 32, 22, 36].map((h) => ["activityScore", h])}
        />
      </Part>
      <Part order={3} at={[258, 64]} tilt={6}>
        <Sheet w={84} h={56} />
        <path
          className="art-soft"
          data-series="sleepScore"
          d="M-31 20V8Q-24-6-15 0T2-4T17-12Q24-16 31-10V20Z"
        />
        <path
          className="art-line"
          data-series="sleepScore"
          d="M-31 8Q-24-6-15 0T2-4T17-12Q24-16 31-10"
        />
      </Part>
    </Art>
  );
}

export function SleepArt() {
  return (
    <Art glow="sleepScore">
      <Part at={[160, 86]}>
        <Night w={212} h={140} r={28} />
      </Part>
      <Part order={2} at={[160, 158]}>
        <Sheet w={168} h={64} r={18} />
        <Bars
          x={-68}
          y={20}
          width={9}
          gap={4.7}
          bars={[
            ["lightMinutes", 16],
            ["deepMinutes", 36],
            ["deepMinutes", 40],
            ["lightMinutes", 20],
            ["remMinutes", 28],
            ["lightMinutes", 16],
            ["deepMinutes", 32],
            ["remMinutes", 26],
            ["lightMinutes", 18],
            ["remMinutes", 30],
          ]}
        />
      </Part>
    </Art>
  );
}

export function WorkoutsArt() {
  return (
    <Art glow="footSports">
      <Part at={[160, 78]}>
        <Sheet w={192} h={124} r={22} />
        <Words x={-78} y={-46} w={54} h={7} />
        <Bars
          x={-78}
          y={44}
          width={15}
          gap={8.5}
          bars={[
            ["footSports", 46],
            ["powerSports", 30],
            null,
            ["glideSports", 58],
            ["powerSports", 38],
            ["footSports", 74],
            null,
          ]}
        />
      </Part>
      <Part order={2} at={[206, 146]} tilt={-18}>
        <rect
          className="art-metal"
          x="-34"
          y="-6"
          width="68"
          height="12"
          rx="4"
        />
        {[-1, 1].map((side) => (
          <g key={side} transform={`scale(${side} 1)`}>
            <rect
              className="art-metal"
              x="54"
              y="-6"
              width="10"
              height="12"
              rx="4"
            />
            <rect
              fill={paint("deepMinutes")}
              x="43"
              y="-23"
              width="14"
              height="46"
              rx="6"
            />
            <rect
              fill={paint("powerSports")}
              x="26"
              y="-34"
              width="18"
              height="68"
              rx="8"
            />
            <rect
              x="30"
              y="-26"
              width="4"
              height="30"
              rx="2"
              fill="#ffffff"
              opacity=".35"
            />
          </g>
        ))}
      </Part>
      <Part order={3} at={[74, 146]}>
        <path fill={paint("glideSports")} d="M-15-40h13L9-8-6-4Z" />
        <path fill={paint("biologicalAge")} d="M15-40H2L-9-8 6-4Z" />
        <circle cy="10" r="24" fill={paint("outsideRange")} />
        <circle
          cy="10"
          r="17.5"
          stroke="#ffffff"
          strokeWidth="2"
          opacity=".6"
        />
        <path
          fill="#ffffff"
          d="M0-1l3.4 7 7.6 1-5.5 5.3 1.3 7.6L0 16.3l-6.8 3.6 1.3-7.6L-11 7l7.6-1Z"
        />
      </Part>
    </Art>
  );
}

export function MealsArt() {
  return (
    <Art glow="energy">
      <Part order={1} at={[60, 100]}>
        <path
          className="art-metal"
          d="M-4 62V4C-13 1-15-6-15-14V-50a2.5 2.5 0 0 1 5 0v28h3.5v-28a2.5 2.5 0 0 1 5 0v28H2v-28a2.5 2.5 0 0 1 5 0v36C7-6 13 1 4 4V62a4 4 0 0 1-8 0Z"
          transform="translate(4 0)"
        />
      </Part>
      <Part order={1} at={[260, 100]}>
        <path
          className="art-metal"
          d="M-5 62V-52C8-50 13-26 11 2Q10 9 3 9V62a4 4 0 0 1-8 0Z"
        />
      </Part>
      <Part at={[160, 100]}>
        <circle r="84" className="art-paper" />
        <Ring r={74} width={8} share={27} series="protein" track={false} />
        <Ring
          r={74}
          width={8}
          from={33}
          share={34}
          series="carbs"
          track={false}
        />
        <Ring
          r={74}
          width={8}
          from={73}
          share={21}
          series="fat"
          track={false}
        />
        <circle r="60" className="art-mute" opacity=".55" />
      </Part>
      <Part order={2} at={[160, 100]}>
        {/* Leaves */}
        {[
          [-30, -20, -50],
          [-14, -34, -12],
          [-36, 2, -96],
        ].map(([x, y, turn]) => (
          <g key={x} transform={`translate(${x} ${y}) rotate(${turn})`}>
            <path
              fill={paint("inRange")}
              d="M0 20C-17 8-15-13 0-23C15-13 17 8 0 20Z"
            />
            <path
              stroke="#ffffff"
              strokeWidth="1.8"
              opacity=".55"
              d="M0 13V-13"
            />
          </g>
        ))}
        {/* Avocado */}
        <g transform="translate(22 -20) rotate(28)">
          <path
            fill="#3f7d3a"
            d="M0-33C10-33 12-18 17-8A21 21 0 1 1-17-8C-12-18-10-33 0-33Z"
          />
          <path
            fill="#dcec9c"
            d="M0-28C7-28 8-15 13-6A16.5 16.5 0 1 1-13-6C-8-15-7-28 0-28Z"
          />
          <circle cy="4" r="9" fill="#8a5630" />
          <circle cx="-3" cy="1" r="2.6" fill="#ffffff" opacity=".4" />
        </g>
        {/* Egg */}
        <g transform="translate(-14 26)">
          <path
            fill="#ffffff"
            d="M-24-4C-22-20-6-20 4-18S26-10 25 3S12 20 0 19S-26 12-24-4Z"
          />
          <circle r="10.5" fill="#ffb52e" />
          <circle cx="-3.5" cy="-3.5" r="3" fill="#ffffff" opacity=".6" />
        </g>
        {/* Tomatoes */}
        {[
          [28, 28, 14],
          [46, 10, 10],
        ].map(([x, y, r]) => (
          <g key={x}>
            <circle cx={x} cy={y} r={r} fill={paint("fat")} />
            <circle
              cx={x! - r! / 3}
              cy={y! - r! / 3}
              r={r! / 4}
              fill="#ffffff"
              opacity=".5"
            />
          </g>
        ))}
      </Part>
    </Art>
  );
}

export function ClinicalArt() {
  const results = [
    ["inRange", 0.45, 46],
    ["inRange", 0.64, 34],
    ["outsideRange", 0.9, 54],
    ["inRange", 0.34, 40],
  ] as const;
  return (
    <Art glow="inRange">
      <Part at={[182, 98]} tilt={3}>
        <Sheet w={140} h={168} r={22} />
        {results.map(([series, at, width], i) => (
          <g key={i} transform={`translate(-50 ${-62 + i * 36})`}>
            <Words x={0} y={0} w={width} />
            <path
              className="art-track"
              data-series={series}
              strokeWidth="8"
              d="M4 18h92"
            />
            <circle className="art-paper" cx={4 + 92 * at} cy="18" r="9" />
            <circle fill={paint(series)} cx={4 + 92 * at} cy="18" r="6.5" />
          </g>
        ))}
      </Part>
      <Part order={2} at={[88, 98]} tilt={14}>
        <path
          className="art-paper"
          d="M-18-62h36V56a18 18 0 0 1-36 0Z"
          opacity=".92"
        />
        <path
          fill={paint("mood")}
          d="M-13-14q6.5-5 13 0t13 0V56a13 13 0 0 1-26 0Z"
        />
        <g fill="#ffffff">
          <circle cx="4" cy="10" r="3" opacity=".5" />
          <circle cx="-3" cy="28" r="2.2" opacity=".5" />
          <circle cx="5" cy="42" r="1.8" opacity=".5" />
          <rect x="-10" y="-6" width="4" height="50" rx="2" opacity=".4" />
        </g>
        {[-40, -28].map((y) => (
          <path
            key={y}
            stroke="var(--art-mute)"
            strokeWidth="2.5"
            d={`M6 ${y}h8`}
          />
        ))}
        <rect
          fill={paint("biologicalAge")}
          x="-23"
          y="-76"
          width="46"
          height="20"
          rx="7"
        />
      </Part>
      <Part order={3} at={[254, 158]}>
        <Tick r={17} />
      </Part>
    </Art>
  );
}

export function GoalsArt() {
  return (
    <Art glow="inRange">
      <Part at={[160, 112]}>
        <path
          fill={paint("recovery")}
          opacity=".55"
          d="M-138 62Q-146 62-140 54L-84-20Q-76-30-68-20L-6 62Z"
        />
        <path
          fill={paint("recovery")}
          opacity=".55"
          d="M10 62L76-4Q84-12 92-4L140 54Q146 62 138 62Z"
        />
      </Part>
      <Part order={1} at={[160, 112]}>
        <path
          fill={paint("recovery")}
          d="M-104 62Q-114 62-107 53L-12-54Q0-67 12-54L107 53Q114 62 104 62Z"
        />
        <path
          fill="#ffffff"
          d="M-36-27L-12-54Q0-67 12-54L36-27Q30-18 22-26Q14-12 4-24Q-6-12-14-26Q-24-16-36-27Z"
        />
        <path
          stroke="#ffffff"
          strokeDasharray="1 9"
          strokeWidth="4"
          d="M-62 54C-20 48 40 44 34 26S-24 14-16-4"
        />
      </Part>
      <Part order={2} at={[160, 52]}>
        <path stroke="#6b6b78" strokeWidth="4" d="M0 0V-38" />
        <path fill={paint("activityScore")} d="M2-39H36L27-28L36-17H2Z" />
      </Part>
      <Sparkle x={238} y={40} r={9} fill={paint("outsideRange")} />
      <Sparkle x={82} y={52} r={6} fill={paint("outsideRange")} />
    </Art>
  );
}
export function InsightsArt() {
  const days = [
    [-84, 32],
    [-74, 14],
    [-62, 36],
    [-52, 18],
    [-42, 2],
    [-30, 20],
    [-20, -4],
    [-8, 10],
    [2, -14],
    [14, -2],
    [26, -26],
    [38, -10],
    [50, -34],
    [64, -22],
    [76, -42],
  ];
  return (
    <Art glow="biologicalAge">
      <Part at={[152, 90]}>
        <Sheet w={220} h={136} r={24} />
        {[-32, 0, 32].map((y) => (
          <path
            key={y}
            stroke="var(--art-mute)"
            strokeWidth="1.5"
            strokeDasharray="1 7"
            d={`M-90 ${y}h180`}
          />
        ))}
        {days.map(([x, y]) => (
          <circle
            key={x}
            fill={paint("biologicalAge")}
            opacity=".5"
            cx={x}
            cy={y}
            r="5"
          />
        ))}
        <path
          className="art-line"
          data-series="biologicalAge"
          d="M-88 34L84-44"
        />
      </Part>
      <Part order={2} at={[212, 112]}>
        <path stroke="#3a3a44" strokeWidth="13" d="M29 29L52 52" />
        <path stroke="#6b6b78" strokeWidth="4" d="M31 27L52 48" />
        <circle r="36" className="art-paper" />
        <clipPath id="art-lens">
          <circle r="31" />
        </clipPath>
        <g clipPath="url(#art-lens)">
          <circle r="31" className="art-soft" data-series="biologicalAge" />
          <path
            stroke="var(--series)"
            data-series="biologicalAge"
            strokeWidth="6"
            d="M-40 18L40-18"
          />
          {[
            [-16, -6],
            [4, 14],
            [14, -18],
          ].map(([cx, cy]) => (
            <circle
              key={cx}
              cx={cx}
              cy={cy}
              r="7.5"
              fill={paint("activityScore")}
            />
          ))}
          <path
            stroke="#ffffff"
            strokeWidth="4"
            opacity=".7"
            d="M-23-10A25 25 0 0 1-10-23"
          />
        </g>
      </Part>
      <Sparkle x={278} y={34} r={11} fill={paint("outsideRange")} />
      <Sparkle x={296} y={56} r={5.5} fill={paint("outsideRange")} />
      <Sparkle x={28} y={150} r={7} fill={paint("biologicalAge")} />
    </Art>
  );
}

/** A person around the origin. The hair behind goes below the face, a fringe above it. */
function Portrait({
  id,
  back,
  shirt,
  skin,
  behind,
  fringe,
  hair,
}: {
  id: string;
  back: Series;
  shirt: Series;
  skin: string;
  hair: string;
  behind?: string;
  fringe: string;
}) {
  return (
    <>
      <clipPath id={"art-" + id}>
        <circle r="36" />
      </clipPath>
      <circle r="41" className="art-paper" />
      <g clipPath={`url(#art-${id})`}>
        <circle r="36" className="art-soft" data-series={back} />
        {behind && <path fill={hair} d={behind} />}
        <path fill={paint(shirt)} d="M-29 44C-29 26-17 20 0 20S29 26 29 44Z" />
        <path fill={skin} d="M-7 8h14v13a7 7 0 0 1-14 0Z" />
        <path fill="#000000" opacity=".1" d="M-7 13q7 6 14 0v4q-7 6-14 0Z" />
        <ellipse cy="-3" rx="14" ry="16" fill={skin} />
        <path fill={hair} d={fringe} />
        <g fill="#2a2023">
          <circle cx="-5.5" cy="-1" r="1.7" />
          <circle cx="5.5" cy="-1" r="1.7" />
        </g>
        <path stroke="#2a2023" strokeWidth="1.7" d="M-4 5.5q4 3.8 8 0" />
        <g fill={paint("mood")} opacity=".35">
          <circle cx="-9" cy="3.5" r="2.6" />
          <circle cx="9" cy="3.5" r="2.6" />
        </g>
      </g>
    </>
  );
}
export function PeopleArt() {
  return (
    <Art glow="biologicalAge">
      <Part order={1} at={[82, 100]} tilt={-4}>
        <Portrait
          id="short"
          back="recovery"
          shirt="recovery"
          skin="#c98a5e"
          hair="#2c211f"
          fringe="M-15-3C-19-24-6-26 2-25C14-24 18-15 15-3C13-9 10-12 5-13C-3-12-10-13-15-3Z"
        />
      </Part>
      <Part order={1} at={[238, 100]} tilt={4}>
        <Portrait
          id="bun"
          back="outsideRange"
          shirt="activityScore"
          skin="#f2c6a0"
          hair="#b4552d"
          behind="M0-34a9 9 0 1 1-.1 0ZM-17-4a17 19 0 0 1 34 0q0 9-3 12h-28q-3-3-3-12Z"
          fringe="M-14.5-4C-15-19-8-22 0-22S15-19 14.5-4C11-8 8-13 3-15C-3-11-10-9-14.5-4Z"
        />
      </Part>
      <Part order={2} at={[160, 70]}>
        <g transform="scale(1.4)">
          <Portrait
            id="long"
            back="biologicalAge"
            shirt="biologicalAge"
            skin="#eab58c"
            hair="#4b2e2a"
            behind="M-19 24C-22 4-24-25 0-25S22 4 19 24Z"
            fringe="M-15-1C-17-20-8-23 0-23S17-20 15-1C13-9 7-13-3-16C-7-11-12-8-15-1Z"
          />
        </g>
      </Part>
      <Part order={3} at={[160, 166]}>
        <ellipse cy="24" rx="40" ry="6" className="art-paper" />
        <rect
          x="-30"
          y="-6"
          width="60"
          height="30"
          rx="8"
          fill={paint("carbs")}
        />
        <path
          fill="#ffffff"
          d="M-30 4V2a9 9 0 0 1 9-9h42a9 9 0 0 1 9 9v2a5 5 0 0 1-10 0a5 5 0 0 1-10 3a5 5 0 0 1-10-2a5 5 0 0 1-10 2a5 5 0 0 1-10-3a5 5 0 0 1-10 0Z"
        />
        {(["glideSports", "outsideRange", "inRange"] as const).map(
          (series, i) => (
            <g key={series} transform={`translate(${-14 + i * 14} -7)`}>
              <path
                className="art-line"
                data-series={series}
                strokeWidth="4"
                d="M0 0V-10"
              />
              <path fill="#ffb52e" d="M0-25q6 6.5 0 11q-6-4.5 0-11Z" />
            </g>
          ),
        )}
      </Part>
      {(
        [
          [42, 40, "mood", 20],
          [66, 24, "inRange", -30],
          [100, 34, "outsideRange", 50],
          [222, 30, "sleepScore", 24],
          [254, 40, "mood", -40],
          [282, 58, "recovery", 60],
        ] as const
      ).map(([x, y, series, turn]) => (
        <rect
          key={x}
          fill={paint(series)}
          width="10"
          height="5"
          rx="2"
          transform={`translate(${x} ${y}) rotate(${turn})`}
        />
      ))}
    </Art>
  );
}

/** `done` checks every box. */
export function TodoArt({ done = false }: { done?: boolean }) {
  return (
    <Art glow="inRange">
      <Part at={[152, 102]} tilt={-3}>
        <rect
          x="-66"
          y="-82"
          width="132"
          height="172"
          rx="20"
          fill={paint("biologicalAge")}
        />
        <rect
          className="art-paper"
          x="-56"
          y="-68"
          width="112"
          height="148"
          rx="12"
        />
        <rect
          className="art-metal"
          x="-26"
          y="-92"
          width="52"
          height="24"
          rx="9"
        />
        <circle cy="-82" r="4" className="art-paper" />
        {[52, 38, 46, 32].map((width, i) => (
          <g key={width} transform={`translate(-42 ${-50 + i * 32})`}>
            {done || i < 2 ? (
              <>
                <rect width="21" height="21" rx="7" fill={paint("inRange")} />
                <path className="art-white" d="M5.5 11l3.5 3.5 6.5-7.5" />
              </>
            ) : (
              <rect
                x="1.5"
                y="1.5"
                width="18"
                height="18"
                rx="6"
                stroke="var(--art-mute)"
                strokeWidth="3"
              />
            )}
            <Words x={31} y={7} w={width} h={7} />
          </g>
        ))}
      </Part>
      {done ? (
        <>
          <Part order={2} at={[218, 156]}>
            <Tick r={22} />
          </Part>
          <Sparkle x={246} y={48} r={11} fill={paint("outsideRange")} />
          <Sparkle x={62} y={68} r={7} fill={paint("inRange")} />
        </>
      ) : (
        <Part order={2} at={[230, 112]} tilt={32}>
          <path fill="#f3c9a0" d="M-9 44H9L0 66Z" />
          <path fill="#3a3a44" d="M-3.3 58H3.3L0 66Z" />
          <rect
            x="-9"
            y="-46"
            width="18"
            height="91"
            fill={paint("outsideRange")}
          />
          <rect
            x="-9"
            y="-46"
            width="6"
            height="91"
            fill="#ffffff"
            opacity=".3"
          />
          <rect className="art-metal" x="-9" y="-54" width="18" height="10" />
          <path
            fill={paint("mood")}
            d="M-9-54v-7a7 7 0 0 1 7-7h4a7 7 0 0 1 7 7v7Z"
          />
        </Part>
      )}
    </Art>
  );
}

export function HabitsArt() {
  const habits: Series[] = [
    "biologicalAge",
    "sleepScore",
    "activityScore",
    "recovery",
  ];
  return (
    <Art glow="inRange">
      <Part at={[156, 94]}>
        <Sheet w={228} h={132} r={24} />
        {habits.map((series, i) => (
          <g key={series} transform={`translate(-88 ${-39 + i * 26})`}>
            <circle r="9" className="art-soft" data-series={series} />
            <circle r="4" fill={paint(series)} />
          </g>
        ))}
        <g transform="translate(-66 -49)">
          <Squares
            rows={[
              [0, 2, 1, 3, 2, 3],
              [1, 0, 2, 2, 3, 3],
              [2, 1, 3, 0, 3, 2],
              [1, 3, 2, 3, 2, 3],
            ]}
            size={20}
            gap={6}
          />
        </g>
      </Part>
      <Part order={2} at={[258, 148]}>
        <Tick r={26} />
      </Part>
      <Sparkle x={286} y={40} r={9} fill={paint("outsideRange")} />
      <Sparkle x={24} y={164} r={6} fill={paint("inRange")} />
    </Art>
  );
}

/** Days side by side, each made of the shapes the review draws them with. */
export function ReviewArt() {
  const width = 44;
  const ground = 184;
  const days = [
    { night: 62, steps: 40 },
    { night: 46, steps: 74 },
    { night: 70, steps: 26 },
    { night: 54, steps: 56 },
    { night: 64, steps: 36 },
  ];
  return (
    <Art glow="mood">
      {days.map(({ night, steps }, i) => {
        const x = 34 + i * (width + 8);
        const arch = ground - night - 6;
        const top = arch - steps;
        const curve = Math.min(width / 2, steps);
        return (
          <g key={x}>
            <rect
              className="art-fill"
              data-series="sleepMinutes"
              x={x}
              y={ground - night}
              width={width}
              height={night}
              rx={width / 2}
            />
            <path
              className="art-fill"
              data-series="steps"
              d={`M${x} ${arch}V${top + curve}a${width / 2} ${curve} 0 0 1 ${width} 0V${arch}Z`}
            />
            <circle
              className="art-fill"
              data-series="mood"
              cx={x + width / 2}
              cy={top - 6 - width / 2}
              r={width / 2}
            />
          </g>
        );
      })}
    </Art>
  );
}
