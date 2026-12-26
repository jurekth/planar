import type { ReactNode, SVGProps } from "react";

// Planar's icon set. Every glyph is drawn on a 16px grid with a 1.5 stroke, round caps
// and joins, and inherits colour from `currentColor`, so weight and optical size stay
// consistent between the sidebar, menus and inline use. Add new glyphs here rather than
// importing third-party icons into screens.
export type IconProps = Omit<SVGProps<SVGSVGElement>, "children"> & {
  size?: number;
};

function glyph(name: string, paths: ReactNode) {
  function Icon({ size = 16, ...props }: IconProps) {
    return (
      <svg
        viewBox="0 0 16 16"
        width={size}
        height={size}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden={props["aria-label"] ? undefined : true}
        focusable="false"
        {...props}
      >
        {paths}
      </svg>
    );
  }
  Icon.displayName = name;
  return Icon;
}

/** A filled dot, drawn with stroke="none" so it stays crisp at small sizes. */
const Dot = ({ cx, cy, r = 0.9 }: { cx: number; cy: number; r?: number }) => (
  <circle cx={cx} cy={cy} r={r} fill="currentColor" stroke="none" />
);

// --- Navigation ---------------------------------------------------------------
// Sidebar glyphs pair the outline with one softly filled area. `--icon-tone` sets how
// strong that fill is, so the current page can deepen it without a second drawing.
const tone = {
  fill: "currentColor",
  style: { fillOpacity: "var(--icon-tone)" },
} as const;

export const DashboardIcon = glyph(
  "DashboardIcon",
  <>
    <rect {...tone} x="2" y="2" width="4.5" height="4.5" rx="1.25" />
    <rect x="9.5" y="2" width="4.5" height="4.5" rx="1.25" />
    <rect x="2" y="9.5" width="4.5" height="4.5" rx="1.25" />
    <rect {...tone} x="9.5" y="9.5" width="4.5" height="4.5" rx="1.25" />
  </>,
);
/** A check inside a loop: done again and again. */
export const HabitsIcon = glyph(
  "HabitsIcon",
  <>
    <circle {...tone} stroke="none" cx="8" cy="8" r="6" />
    <path d="M13.5 5.6A6 6 0 1 0 14 8M13.75 2.5v3.25H10.5" />
    <path d="M5.75 8.25l1.6 1.6 3-3.2" />
  </>,
);
export const HealthIcon = glyph(
  "HealthIcon",
  <path
    {...tone}
    d="M8 13.75C4.25 11.25 1.75 9 1.75 6A3.4 3.4 0 0 1 8 4.25 3.4 3.4 0 0 1 14.25 6c0 3-2.5 5.25-6.25 7.75Z"
  />,
);
export const SleepIcon = glyph(
  "SleepIcon",
  <>
    <path {...tone} d="M13.75 9.75A6 6 0 1 1 6.25 2.25a5 5 0 0 0 7.5 7.5Z" />
    <path
      fill="currentColor"
      stroke="none"
      d="M11.75 1c.3 1.8 1 2.5 2.75 2.75-1.75.25-2.45.95-2.75 2.75-.3-1.8-1-2.5-2.75-2.75C10.75 3.5 11.45 2.8 11.75 1Z"
    />
  </>,
);
/** A dumbbell. */
export const WorkoutsIcon = glyph(
  "WorkoutsIcon",
  <>
    <rect {...tone} x="3" y="3.75" width="2.75" height="8.5" rx="1.25" />
    <rect {...tone} x="10.25" y="3.75" width="2.75" height="8.5" rx="1.25" />
    <path d="M5.75 8h4.5M1.25 6.75v2.5M14.75 6.75v2.5" />
  </>,
);
export const MealsIcon = glyph(
  "MealsIcon",
  <>
    <path
      {...tone}
      d="M2.75 7.75h10.5a1 1 0 0 1 1 1.1 6.27 6.27 0 0 1-12.5 0 1 1 0 0 1 1-1.1Z"
    />
    <path d="M6 1.75c-1 1.1 1 1.9 0 3M10 1.75c-1 1.1 1 1.9 0 3" />
  </>,
);
/** A tilted sample tube. The liquid's surface stays level. */
export const ClinicalIcon = glyph(
  "ClinicalIcon",
  <g transform="rotate(45 8 8)">
    <path {...tone} d="M5.5 11.25l5-5v7a2.5 2.5 0 0 1-5 0Z" />
    <path d="M5.5 11.25v-9M10.5 6.25v-4M4.5 2.25h7" />
  </g>,
);
export const GoalsIcon = glyph(
  "GoalsIcon",
  <>
    <path {...tone} stroke="none" d="M3.5 2.75h9.25L10.5 6l2.25 3.25H3.5Z" />
    <path d="M3.5 14.25V2.75h9.25L10.5 6l2.25 3.25H3.5" />
  </>,
);
export const InsightsIcon = glyph(
  "InsightsIcon",
  <>
    <path
      {...tone}
      stroke="none"
      d="M1.75 11 5.25 7l3 2.5 3.2-4.5 1.05.25v9H1.75Z"
    />
    <path d="M1.75 11 5.25 7l3 2.5 3.2-4.5M1.75 14.25h12.5" />
    <circle cx="12.5" cy="3.5" r="1.75" />
  </>,
);
export const ReviewIcon = glyph(
  "ReviewIcon",
  <>
    <path {...tone} stroke="none" d="M6 2.25h4v11.5H6Z" />
    <rect x="1.75" y="2.25" width="12.5" height="11.5" rx="2" />
    <path d="M6 2.25v11.5M10 2.25v11.5" />
  </>,
);
export const ConnectionsIcon = glyph(
  "ConnectionsIcon",
  <>
    <path
      {...tone}
      d="M4.25 5h7.5a1 1 0 0 1 1 1v1.25a4.75 4.75 0 0 1-9.5 0V6a1 1 0 0 1 1-1Z"
    />
    <path d="M5.75 5V1.75M10.25 5V1.75M8 12v2.25" />
  </>,
);
export const PreferencesIcon = glyph(
  "PreferencesIcon",
  <>
    <circle {...tone} cx="10.25" cy="4.75" r="2" />
    <circle {...tone} cx="5.75" cy="11.25" r="2" />
    <path d="M1.75 4.75h6.5M12.25 4.75h2M1.75 11.25h2M7.75 11.25h6.5" />
  </>,
);
export const SidebarIcon = glyph(
  "SidebarIcon",
  <>
    <path
      {...tone}
      d="M6.25 2.75v10.5h-2a2.5 2.5 0 0 1-2.5-2.5v-5.5a2.5 2.5 0 0 1 2.5-2.5Z"
    />
    <path d="M6.25 2.75h5.5a2.5 2.5 0 0 1 2.5 2.5v5.5a2.5 2.5 0 0 1-2.5 2.5h-5.5" />
  </>,
);
export const CalendarIcon = glyph(
  "CalendarIcon",
  <>
    <path
      {...tone}
      stroke="none"
      d="M4 3.25h8a2 2 0 0 1 2 2V7H2V5.25a2 2 0 0 1 2-2Z"
    />
    <rect x="2" y="3.25" width="12" height="11" rx="2" />
    <path d="M5.25 1.75v3M10.75 1.75v3M2 7h12" />
  </>,
);
export const TodoIcon = glyph(
  "TodoIcon",
  <>
    <rect {...tone} stroke="none" x="2" y="2" width="12" height="12" rx="3" />
    <rect x="2" y="2" width="12" height="12" rx="3" />
    <path d="M5.25 8.25l2 2 3.5-4.25" />
  </>,
);
export const BellIcon = glyph(
  "BellIcon",
  <>
    <path
      {...tone}
      d="M8 1.75a4 4 0 0 0-4 4c0 3.5-1.5 4.5-1.5 5.5h11c0-1-1.5-2-1.5-5.5a4 4 0 0 0-4-4z"
    />
    <path d="M6.5 13.75a1.75 1.75 0 0 0 3 0" />
  </>,
);
export const InboxIcon = glyph(
  "InboxIcon",
  <>
    <path d="M2.5 9.5l1.6-5a1.5 1.5 0 0 1 1.4-1h5a1.5 1.5 0 0 1 1.4 1l1.6 5V12a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2.5 12z" />
    <path d="M2.5 9.5h3.2a1 1 0 0 1 .9.6 1.6 1.6 0 0 0 2.8 0 1 1 0 0 1 .9-.6h3.2" />
  </>,
);
export const MyIssuesIcon = glyph(
  "MyIssuesIcon",
  <>
    <circle cx="8" cy="5.5" r="2.5" />
    <path d="M3 13.5c.6-2.3 2.4-3.5 5-3.5s4.4 1.2 5 3.5" />
  </>,
);
export const IssuesIcon = glyph(
  "IssuesIcon",
  <>
    <circle cx="8" cy="8" r="5.5" />
    <Dot cx={8} cy={8} r={1.5} />
  </>,
);
export const ProjectsIcon = glyph(
  "ProjectsIcon",
  <>
    <path d="M8 2.5l5.5 3L8 8.5l-5.5-3z" />
    <path d="M2.5 8.25L8 11.25l5.5-3" />
    <path d="M2.5 10.75L8 13.75l5.5-3" />
  </>,
);
export const AgentsIcon = glyph(
  "AgentsIcon",
  <>
    <rect x="2.75" y="5.5" width="10.5" height="7.5" rx="2.5" />
    <path d="M8 5.5V3" />
    <Dot cx={8} cy={2.5} r={0.8} />
    <Dot cx={6} cy={9.25} r={0.85} />
    <Dot cx={10} cy={9.25} r={0.85} />
  </>,
);
export const RepositoriesIcon = glyph(
  "RepositoriesIcon",
  <>
    <rect x="2.5" y="2.5" width="11" height="11" rx="3" />
    <path d="M6.5 6.25L4.9 8l1.6 1.75M9.5 6.25L11.1 8 9.5 9.75" />
  </>,
);
export const ActivityIcon = glyph(
  "ActivityIcon",
  <path d="M2 8.5h2.6l1.9-4.8 3 8.6 1.9-3.8H14" />,
);
export const PipelineIcon = glyph(
  "PipelineIcon",
  <>
    <circle cx="3.75" cy="8" r="1.75" />
    <rect x="9.75" y="6.25" width="4" height="3.5" rx="1" />
    <path d="M5.5 8h4.25" />
  </>,
);
export const TriggerIcon = glyph(
  "TriggerIcon",
  <path d="M9 1.75L3.5 9h4l-.5 5.25L12.5 7h-4z" />,
);
export const WorkflowIcon = glyph(
  "WorkflowIcon",
  <>
    <rect x="6" y="2" width="4" height="3.5" rx="1" />
    <rect x="1.75" y="10.5" width="4" height="3.5" rx="1" />
    <rect x="10.25" y="10.5" width="4" height="3.5" rx="1" />
    <path d="M8 5.5v2.25M3.75 10.5V9.25a1.5 1.5 0 0 1 1.5-1.5h5.5a1.5 1.5 0 0 1 1.5 1.5v1.25" />
  </>,
);
export const SettingsIcon = glyph(
  "SettingsIcon",
  <>
    <circle cx="8" cy="8" r="4.25" />
    <circle cx="8" cy="8" r="1.5" />
    <path d="M8 1.5v2.25M8 12.25v2.25M1.5 8h2.25M12.25 8h2.25M3.4 3.4L5 5M11 11l1.6 1.6M12.6 3.4L11 5M5 11l-1.6 1.6" />
  </>,
);

// --- Actions and controls ------------------------------------------------------
export const PlusIcon = glyph("PlusIcon", <path d="M8 3.5v9M3.5 8h9" />);
export const MinusIcon = glyph("MinusIcon", <path d="M3.5 8h9" />);
export const CheckIcon = glyph("CheckIcon", <path d="M3.5 8.5l3 3 6-7" />);
export const CloseIcon = glyph("CloseIcon", <path d="M4 4l8 8M12 4l-8 8" />);
export const ChevronDownIcon = glyph(
  "ChevronDownIcon",
  <path d="M4 6l4 4 4-4" />,
);
export const ChevronRightIcon = glyph(
  "ChevronRightIcon",
  <path d="M6 4l4 4-4 4" />,
);
export const ChevronLeftIcon = glyph(
  "ChevronLeftIcon",
  <path d="M10 4L6 8l4 4" />,
);
export const ArrowLeftIcon = glyph(
  "ArrowLeftIcon",
  <path d="M13 8H3M7 4L3 8l4 4" />,
);
export const ArrowUpIcon = glyph(
  "ArrowUpIcon",
  <path d="M8 13V3M4 7l4-4 4 4" />,
);
export const ArrowDownIcon = glyph(
  "ArrowDownIcon",
  <path d="M8 3v10M4 9l4 4 4-4" />,
);
export const ArrowUpRightIcon = glyph(
  "ArrowUpRightIcon",
  <path d="M5 11l6-6M6 5h5v5" />,
);
export const EllipsisIcon = glyph(
  "EllipsisIcon",
  <>
    <Dot cx={3.5} cy={8} r={1.1} />
    <Dot cx={8} cy={8} r={1.1} />
    <Dot cx={12.5} cy={8} r={1.1} />
  </>,
);
export const SearchIcon = glyph(
  "SearchIcon",
  <>
    <circle cx="7" cy="7" r="4.25" />
    <path d="M10.25 10.25l3.25 3.25" />
  </>,
);
export const SunIcon = glyph(
  "SunIcon",
  <>
    <circle cx="8" cy="8" r="2.6" />
    <path d="M8 1.75v1.5M8 12.75v1.5M1.75 8h1.5M12.75 8h1.5M3.6 3.6l1 1M11.4 11.4l1 1M12.4 3.6l-1 1M4.6 11.4l-1 1" />
  </>,
);
export const MoonIcon = glyph(
  "MoonIcon",
  <path d="M13 9.6A5.5 5.5 0 1 1 6.4 3a4.4 4.4 0 0 0 6.6 6.6z" />,
);
export const SortIcon = glyph(
  "SortIcon",
  <path d="M2.5 4.25h11M2.5 8h7.5M2.5 11.75h4" />,
);
export const PencilIcon = glyph(
  "PencilIcon",
  <>
    <path d="M10 3.5l2.5 2.5-7 7H3v-2.5z" />
    <path d="M8.75 4.75l2.5 2.5" />
  </>,
);
export const TrashIcon = glyph(
  "TrashIcon",
  <>
    <path d="M3 4.5h10M6.5 4.5V3h3v1.5" />
    <path d="M4.5 4.5l.6 8a1 1 0 0 0 1 .9h3.8a1 1 0 0 0 1-.9l.6-8M6.75 7v3.5M9.25 7v3.5" />
  </>,
);
export const CopyIcon = glyph(
  "CopyIcon",
  <>
    <rect x="5.5" y="5.5" width="8" height="8" rx="2" />
    <path d="M10.5 5.5v-1a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h1" />
  </>,
);
export const PlayIcon = glyph("PlayIcon", <path d="M5 3.25v9.5L12.5 8z" />);

export const BookmarkIcon = glyph(
  "BookmarkIcon",
  <path d="M4 3.75a1.5 1.5 0 0 1 1.5-1.5h5a1.5 1.5 0 0 1 1.5 1.5v10L8 10.75l-4 3z" />,
);
export const StopIcon = glyph(
  "StopIcon",
  <rect x="4" y="4" width="8" height="8" rx="1.5" fill="currentColor" />,
);
export const PauseIcon = glyph("PauseIcon", <path d="M5.5 4v8M10.5 4v8" />);
export const SkipIcon = glyph(
  "SkipIcon",
  <path d="M3.75 3.75v8.5L10 8zM12.25 3.75v8.5" />,
);
export const FullscreenIcon = glyph(
  "FullscreenIcon",
  <path d="M9.75 2.75h3.5v3.5M13 3L9.5 6.5M6.25 13.25h-3.5v-3.5M3 13l3.5-3.5" />,
);
export const ExitFullscreenIcon = glyph(
  "ExitFullscreenIcon",
  <path d="M13 6.5H9.5V3M9.75 6.25l3.5-3.5M3 9.5h3.5V13M6.25 9.75l-3.5 3.5" />,
);
export const ExpandIcon = glyph(
  "ExpandIcon",
  <>
    <rect x="2.25" y="2.75" width="11.5" height="10.5" rx="2" />
    <path d="M8.75 5.5H11v2.25M7.25 10.5H5V8.25" />
  </>,
);
export const RainIcon = glyph(
  "RainIcon",
  <path d="M4.75 9.5a2.75 2.75 0 0 1-.2-5.5 3.75 3.75 0 0 1 7.1.9A2.35 2.35 0 0 1 11.5 9.5M5.5 11.5l-.75 2M8.5 9.5l-1.25 4M11 11.5l-.75 2" />,
);
export const WavesIcon = glyph(
  "WavesIcon",
  <path d="M2 5c1 0 1-1 2-1s1 1 2 1 1-1 2-1 1 1 2 1 1-1 2-1 1 1 2 1M2 8.5c1 0 1-1 2-1s1 1 2 1 1-1 2-1 1 1 2 1 1-1 2-1 1 1 2 1M2 12c1 0 1-1 2-1s1 1 2 1 1-1 2-1 1 1 2 1 1-1 2-1 1 1 2 1" />,
);
export const WindIcon = glyph(
  "WindIcon",
  <path d="M2 6h6.25A1.75 1.75 0 1 0 6.5 4.25M2 8.75h9.75A1.75 1.75 0 1 0 10 7M2 11.5h5.25A1.5 1.5 0 1 1 5.75 13" />,
);
export const NoiseIcon = glyph(
  "NoiseIcon",
  <path d="M2.5 7v2M4.7 5v6M6.9 3v10M9.1 5.75v4.5M11.3 4v8M13.5 7v2" />,
);
export const CloudIcon = glyph(
  "CloudIcon",
  <path d="M5 12.25a3 3 0 0 1-.4-5.97 3.9 3.9 0 0 1 7.35.97 2.55 2.55 0 0 1-.45 5z" />,
);
export const PianoIcon = glyph(
  "PianoIcon",
  <>
    <rect x="2.25" y="3" width="11.5" height="10" rx="1.75" />
    <path d="M6.1 13V9M9.9 13V9M6.1 3v5.5M9.9 3v5.5" strokeWidth={2} />
  </>,
);
export const HeadphonesIcon = glyph(
  "HeadphonesIcon",
  <>
    <path d="M2.75 10V8a5.25 5.25 0 0 1 10.5 0v2" />
    <rect x="2.75" y="9" width="2.75" height="4" rx="1.25" />
    <rect x="10.5" y="9" width="2.75" height="4" rx="1.25" />
  </>,
);
export const SoundIcon = glyph(
  "SoundIcon",
  <path d="M2.5 6.25v3.5h2.25L8 12.5v-9L4.75 6.25zM10.5 6a3 3 0 0 1 0 4M12.5 4.25a5.5 5.5 0 0 1 0 7.5" />,
);
export const RepeatIcon = glyph(
  "RepeatIcon",
  <>
    <path d="M10.75 1.75l2.25 2.25-2.25 2.25M3 7.5V6a2 2 0 0 1 2-2h8" />
    <path d="M5.25 14.25L3 12l2.25-2.25M13 8.5V10a2 2 0 0 1-2 2H3" />
  </>,
);
export const ArchiveIcon = glyph(
  "ArchiveIcon",
  <>
    <rect x="2" y="2.75" width="12" height="3.25" rx="1" />
    <path d="M3.25 6v5.25a2 2 0 0 0 2 2h5.5a2 2 0 0 0 2-2V6M6.5 8.75h3" />
  </>,
);

/** Three rising bars, with as many of them solid as the level is high. */
export function UrgencyIcon({
  bars = 0,
  ...props
}: IconProps & { bars?: number }) {
  const { size = 16, ...rest } = props;
  return (
    <svg
      viewBox="0 0 16 16"
      width={size}
      height={size}
      fill="currentColor"
      aria-hidden={rest["aria-label"] ? undefined : true}
      focusable="false"
      {...rest}
    >
      {[5, 8.5, 12].map((height, index) => (
        <rect
          key={height}
          x={2 + index * 4.5}
          y={14 - height}
          width="3"
          height={height}
          rx="1"
          opacity={index < bars ? 1 : 0.35}
        />
      ))}
    </svg>
  );
}

// --- Content and state ----------------------------------------------------------
export const FileIcon = glyph(
  "FileIcon",
  <>
    <path d="M4.5 1.75h4.75L13 5.5v7a1.75 1.75 0 0 1-1.75 1.75h-6.75a1.75 1.75 0 0 1-1.75-1.75v-9a1.75 1.75 0 0 1 1.75-1.75z" />
    <path d="M9 2v3.5h3.75" />
  </>,
);
export const FolderIcon = glyph(
  "FolderIcon",
  <path d="M2 4.5A1.5 1.5 0 0 1 3.5 3h2.7l1.5 1.75h4.8A1.5 1.5 0 0 1 14 6.25v5.25A1.5 1.5 0 0 1 12.5 13h-9A1.5 1.5 0 0 1 2 11.5z" />,
);
export const LabelIcon = glyph(
  "LabelIcon",
  <>
    <path d="M2.5 8.2V3.5a1 1 0 0 1 1-1h4.7a1 1 0 0 1 .7.3l5.1 5.1a1 1 0 0 1 0 1.4l-4.7 4.7a1 1 0 0 1-1.4 0L2.8 8.9a1 1 0 0 1-.3-.7z" />
    <Dot cx={5.5} cy={5.5} />
  </>,
);
export const ShieldCheckIcon = glyph(
  "ShieldCheckIcon",
  <>
    <path d="M8 1.75l5 1.75v4c0 3-2 5.2-5 6.75-3-1.55-5-3.75-5-6.75v-4z" />
    <path d="M5.75 8l1.5 1.5 3-3.25" />
  </>,
);
export const LockIcon = glyph(
  "LockIcon",
  <>
    <rect x="3.25" y="7" width="9.5" height="6.5" rx="2" />
    <path d="M5.5 7V5.25a2.5 2.5 0 0 1 5 0V7" />
  </>,
);
export const ServerIcon = glyph(
  "ServerIcon",
  <>
    <rect x="2.5" y="2.5" width="11" height="4.5" rx="1.5" />
    <rect x="2.5" y="9" width="11" height="4.5" rx="1.5" />
    <Dot cx={5} cy={4.75} r={0.75} />
    <Dot cx={5} cy={11.25} r={0.75} />
  </>,
);
export const BranchIcon = glyph(
  "BranchIcon",
  <>
    <circle cx="4.5" cy="3.5" r="1.5" />
    <circle cx="4.5" cy="12.5" r="1.5" />
    <circle cx="11.5" cy="5.5" r="1.5" />
    <path d="M4.5 5v6M11.5 7v.5A2.5 2.5 0 0 1 9 10H4.5" />
  </>,
);
export const SplitIcon = glyph(
  "SplitIcon",
  <>
    <path d="M8 13.5V8M8 8L4.5 4.5M8 8l3.5-3.5" />
    <path d="M4.5 7.5v-3h3M8.5 4.5h3v3" />
  </>,
);
/** Fan-out: one line splitting into three concurrent lines. */
export const ParallelIcon = glyph(
  "ParallelIcon",
  <>
    <path d="M2.5 8h3" />
    <path d="M5.5 8c1.5 0 1.5-4.5 3.5-4.5h4.5M5.5 8h8M5.5 8c1.5 0 1.5 4.5 3.5 4.5h4.5" />
  </>,
);
/** Fan-in: three lines converging into one. */
export const JoinIcon = glyph(
  "JoinIcon",
  <>
    <path d="M13.5 8h-3" />
    <path d="M10.5 8c-1.5 0-1.5-4.5-3.5-4.5H2.5M10.5 8h-8M10.5 8c-1.5 0-1.5 4.5-3.5 4.5H2.5" />
  </>,
);
export const ListIcon = glyph(
  "ListIcon",
  <>
    <path d="M6 4h7.5M6 8h7.5M6 12h7.5" />
    <Dot cx={2.9} cy={4} r={0.8} />
    <Dot cx={2.9} cy={8} r={0.8} />
    <Dot cx={2.9} cy={12} r={0.8} />
  </>,
);
export const HistoryIcon = glyph(
  "HistoryIcon",
  <>
    <path d="M2.5 8a5.5 5.5 0 1 0 1.8-4.1L2.5 5.5" />
    <path d="M2.5 2.75v2.75H5.25M8 5v3l2 1.25" />
  </>,
);
export const ClockIcon = glyph(
  "ClockIcon",
  <>
    <circle cx="8" cy="8" r="5.75" />
    <path d="M8 4.75V8l2.25 1.5" />
  </>,
);
export const InfoIcon = glyph(
  "InfoIcon",
  <>
    <circle cx="8" cy="8" r="5.75" />
    <path d="M8 7.5v3.25" />
    <Dot cx={8} cy={5.4} r={0.8} />
  </>,
);
export const HelpIcon = glyph(
  "HelpIcon",
  <>
    <circle cx="8" cy="8" r="5.75" />
    <path d="M6.4 6.3a1.7 1.7 0 1 1 2.4 1.6c-.5.3-.8.6-.8 1.2" />
    <Dot cx={8} cy={11} r={0.8} />
  </>,
);
export const WarningIcon = glyph(
  "WarningIcon",
  <>
    <path d="M7.1 2.9a1 1 0 0 1 1.8 0l4.9 8.5A1 1 0 0 1 12.9 13H3.1a1 1 0 0 1-.9-1.6z" />
    <path d="M8 6.25v2.5" />
    <Dot cx={8} cy={10.7} r={0.75} />
  </>,
);

// --- Pipeline steps --------------------------------------------------------------
export const BuildIcon = glyph(
  "BuildIcon",
  <>
    <path d="M8 1.75l5.5 3v6.5l-5.5 3-5.5-3v-6.5z" />
    <path d="M2.75 4.9L8 8l5.25-3.1M8 8v5.9" />
  </>,
);
export const DeployIcon = glyph(
  "DeployIcon",
  <>
    <path d="M8 1.75c2.5 1.5 3.5 4 3.5 6.5L8 12.25 4.5 8.25c0-2.5 1-5 3.5-6.5z" />
    <circle cx="8" cy="6.25" r="1" />
    <path d="M4.5 9.5L2.75 12M11.5 9.5l1.75 2.5M7 14h2" />
  </>,
);

// --- Priority -----------------------------------------------------------------
/** Linear-style signal bars; level 0 is "none", 4 is "urgent". */
export function PriorityIcon({
  level,
  size = 16,
  ...props
}: IconProps & { level: number }) {
  const names = ["No priority", "Low", "Medium", "High", "Urgent"];
  const name = names[Math.min(level, 4)];
  // Decorative when the caller hides it because adjacent text already names it.
  const a11y = props["aria-hidden"]
    ? { "aria-hidden": true as const }
    : { role: "img" as const, "aria-label": name };
  if (level <= 0) return <MinusIcon size={size} {...props} {...a11y} />;
  if (level >= 4)
    return (
      <svg viewBox="0 0 16 16" width={size} height={size} {...props} {...a11y}>
        <rect
          x="2"
          y="2"
          width="12"
          height="12"
          rx="3.25"
          fill="currentColor"
        />
        <path
          d="M8 4.75v3.9"
          stroke="var(--background, #fff)"
          strokeWidth={1.6}
          strokeLinecap="round"
        />
        <circle cx="8" cy="11" r="0.95" fill="var(--background, #fff)" />
      </svg>
    );
  const bars = [
    { x: 2.25, y: 9.5, h: 4 },
    { x: 6.75, y: 6.5, h: 7 },
    { x: 11.25, y: 3, h: 10.5 },
  ];
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} {...props} {...a11y}>
      {bars.map((bar, index) => (
        <rect
          key={bar.x}
          x={bar.x}
          y={bar.y}
          width="2.5"
          height={bar.h}
          rx="1"
          fill="currentColor"
          opacity={index < level ? 1 : 0.28}
        />
      ))}
    </svg>
  );
}
export const UserIcon = glyph(
  "UserIcon",
  <>
    <circle cx="8" cy="5.5" r="2.5" />
    <path d="M3 13.25c.4-2.2 2.3-3.5 5-3.5s4.6 1.3 5 3.5" />
  </>,
);
export const PeopleIcon = glyph(
  "PeopleIcon",
  <>
    <circle {...tone} cx="6" cy="5.25" r="2.5" />
    <path {...tone} d="M1.5 13.25c.3-2.4 2-3.75 4.5-3.75s4.2 1.35 4.5 3.75Z" />
    <path d="M10.75 3a2.5 2.5 0 0 1 0 4.5M12.25 9.9c1.3.55 2.05 1.7 2.25 3.35" />
  </>,
);
export const LogOutIcon = glyph(
  "LogOutIcon",
  <path d="M6.5 13.5h-2a1.5 1.5 0 0 1-1.5-1.5V4a1.5 1.5 0 0 1 1.5-1.5h2M10.5 11l3-3-3-3M13.5 8h-7" />,
);
export const MealIcon = glyph(
  "MealIcon",
  <path d="M2 2v4q2 3 4 0V2M4 2v12M12 14V2q-3 2-3 7h3" />,
);
export const HomeIcon = glyph(
  "HomeIcon",
  <path d="M1 7l7-6 7 6M3 6v8h10V6M7 14v-4h2v4" />,
);
export const BookIcon = glyph(
  "BookIcon",
  <path d="M8 4Q5 2 1 3v10q4-1 7 1 3-2 7-1V3Q11 2 8 4v10" />,
);
export const WorkIcon = glyph(
  "WorkIcon",
  <>
    <rect x="1" y="5" width="14" height="9" rx="2" />
    <path d="M5 5V2h6v3M1 9h14M8 9v1" />
  </>,
);
export const NumberIcon = glyph(
  "NumberIcon",
  <path d="M6.5 2 4 14M12 2 9.5 14M2.5 6h12M1.5 10h12" />,
);
export const RatingIcon = glyph(
  "RatingIcon",
  <path d="m8 1.5 2 4.2 4.6.6-3.3 3.2.8 4.6L8 12l-4.1 2.1.8-4.6-3.3-3.2 4.6-.6Z" />,
);
export const DumbbellIcon = glyph(
  "DumbbellIcon",
  <path d="M5.5 8h5M4.25 4.5v7M11.75 4.5v7M2 6.25v3.5M14 6.25v3.5" />,
);
export const MountainIcon = glyph(
  "MountainIcon",
  <path d="M1.75 13l4.5-8 2.75 4.75L10.5 7.5 14.25 13z" />,
);
export const SmileIcon = glyph(
  "SmileIcon",
  <>
    <circle cx="8" cy="8" r="6" />
    <path d="M5.5 9.5a2.9 2.9 0 0 0 5 0" />
    <Dot cx={6} cy={6.5} />
    <Dot cx={10} cy={6.5} />
  </>,
);

// --- Activities ----------------------------------------------------------------
export const LearningIcon = glyph(
  "LearningIcon",
  <path d="M8 3 1.5 6 8 9l6.5-3ZM4.25 7.5v3.25c1 1 2.25 1.5 3.75 1.5s2.75-.5 3.75-1.5V7.5M14.5 6v3.75" />,
);
export const CodeIcon = glyph(
  "CodeIcon",
  <path d="M5 4.5 1.5 8 5 11.5M11 4.5 14.5 8 11 11.5M9 3 7 13" />,
);
export const MusicIcon = glyph(
  "MusicIcon",
  <>
    <circle cx="4.25" cy="12" r="1.75" />
    <circle cx="11.25" cy="10.5" r="1.75" />
    <path d="M6 12V3.25l7-1.5v8.75" />
  </>,
);
export const PaletteIcon = glyph(
  "PaletteIcon",
  <>
    <path d="M8 1.75a6.25 6.25 0 0 0 0 12.5c1 0 1.5-.7 1.5-1.4 0-.9-.75-1.1-.75-1.9 0-.8.6-1.45 1.5-1.45H12a2.25 2.25 0 0 0 2.25-2.25C14.25 4 11.4 1.75 8 1.75Z" />
    <Dot cx={4.75} cy={8.5} />
    <Dot cx={6.25} cy={5.25} />
    <Dot cx={10} cy={5.25} />
  </>,
);
export const CameraIcon = glyph(
  "CameraIcon",
  <>
    <path d="M5.25 4.25 6.25 2.5h3.5l1 1.75h1.75A1.75 1.75 0 0 1 14.25 6v5.5a1.75 1.75 0 0 1-1.75 1.75h-9a1.75 1.75 0 0 1-1.75-1.75V6A1.75 1.75 0 0 1 3.5 4.25Z" />
    <circle cx="8" cy="8.5" r="2.25" />
  </>,
);
export const GameIcon = glyph(
  "GameIcon",
  <>
    <path d="M5 4h6a3.25 3.25 0 0 1 3.2 2.7l.55 3.4a1.9 1.9 0 0 1-3.3 1.55L10 10H6l-1.45 1.65a1.9 1.9 0 0 1-3.3-1.55l.55-3.4A3.25 3.25 0 0 1 5 4ZM5.5 6v2M4.5 7h2" />
    <Dot cx={10.75} cy={7} />
  </>,
);
export const CoffeeIcon = glyph(
  "CoffeeIcon",
  <path d="M2.5 5.75h8.75V10a3.5 3.5 0 0 1-3.5 3.5H6A3.5 3.5 0 0 1 2.5 10ZM11.25 6.75H12a2 2 0 0 1 0 4h-.9M5.25 2v1.5M8.5 2v1.5" />,
);
export const WineIcon = glyph(
  "WineIcon",
  <path d="M4.5 1.75h7C12 5.25 10.75 8.5 8 8.5S4 5.25 4.5 1.75ZM4.4 5h7.2M8 8.5v5.75M5.5 14.25h5" />,
);
export const BikeIcon = glyph(
  "BikeIcon",
  <>
    <circle cx="3.75" cy="10.75" r="2.5" />
    <circle cx="12.25" cy="10.75" r="2.5" />
    <path d="M3.75 10.75 6 6h4.5l1.75 4.75M6 6l1.75 4.75L10.5 6 9.75 3.5h2M5 3.75h2M5.5 3.75 6 6" />
  </>,
);
export const SwimIcon = glyph(
  "SwimIcon",
  <>
    <circle cx="12" cy="5.75" r="1.5" />
    <path d="M3.25 8.5 6 6.5 4.75 3.75 8 3l2.25 5.5M1.5 11.5c1.1 0 1.1 1.25 2.2 1.25s1.05-1.25 2.15-1.25S6.9 12.75 8 12.75s1.1-1.25 2.15-1.25 1.05 1.25 2.15 1.25 1.1-1.25 2.2-1.25" />
  </>,
);
export const RunIcon = glyph(
  "RunIcon",
  <>
    <circle cx="10.75" cy="2.75" r="1.25" />
    <path d="M4 6.75 5.75 4.5 8.75 5 7 8.75l2.75 1.75-.75 3.75M7 8.75 5.75 11H2.5M8.75 5l1.5 2.25h2.5" />
  </>,
);
export const RouteIcon = glyph(
  "RouteIcon",
  <>
    <circle cx="3.75" cy="12.25" r="1.75" />
    <circle cx="12.25" cy="3.75" r="1.75" />
    <path d="M5.5 12.25h5.25a2.125 2.125 0 0 0 0-4.25h-5.5a2.125 2.125 0 0 1 0-4.25h5.25" />
  </>,
);
export const TrophyIcon = glyph(
  "TrophyIcon",
  <path d="M4.75 2.25h6.5v4a3.25 3.25 0 0 1-6.5 0ZM4.75 3.5H2.5c0 2 .75 3.25 2.5 3.5M11.25 3.5h2.25c0 2-.75 3.25-2.5 3.5M8 9.5v2.25M5.5 13.75h5M6.5 13.75c0-1.25.5-2 1.5-2s1.5.75 1.5 2" />,
);
export const RowIcon = glyph(
  "RowIcon",
  <>
    <path d="M1.75 8.5h12.5c-.5 2-1.9 3-4 3H5.75c-2.1 0-3.5-1-4-3Z" />
    <path d="M10.75 2.25 5 14.25M10.75 2.25l1.5.75" />
  </>,
);
export const SnowIcon = glyph(
  "SnowIcon",
  <path d="M8 1.75v12.5M2.6 4.9l10.8 6.2M13.4 4.9 2.6 11.1M6.25 2.75 8 4.25l1.75-1.5M6.25 13.25 8 11.75l1.75 1.5" />,
);
/** A carabiner. */
export const ClimbIcon = glyph(
  "ClimbIcon",
  <path d="M11.5 8.75v1.5a4 4 0 0 1-4 4 3 3 0 0 1-3-3v-6a3.5 3.5 0 0 1 7 0M11.5 5.25 10 8.75h1.5" />,
);
export const YogaIcon = glyph(
  "YogaIcon",
  <>
    <circle cx="8" cy="3" r="1.25" />
    <path d="M8 6.25v3.5M8 6.25c-1.5 0-2 1.5-3.75 3.5M8 6.25c1.5 0 2 1.5 3.75 3.5M8 9.75c-1.5 1.5-3.25 2-5.25 2.25.5 1.25 1.75 1.5 5.25 1.5s4.75-.25 5.25-1.5C11.25 11.75 9.5 11.25 8 9.75Z" />
  </>,
);
export const RacketIcon = glyph(
  "RacketIcon",
  <>
    <ellipse
      cx="6.5"
      cy="6.25"
      rx="3.75"
      ry="4.5"
      transform="rotate(-45 6.5 6.25)"
    />
    <path d="M9.5 9.25l4.25 4.25M4.25 8.5l4.5-4.5" />
    <Dot cx={13} cy={4} r={1.1} />
  </>,
);
export const FootballIcon = glyph(
  "FootballIcon",
  <>
    <circle cx="8" cy="8" r="6" />
    <path d="M8 5.5l2.4 1.75-.9 2.8H6.5l-.9-2.8ZM8 5.5V2M10.4 7.25l3.3-1M9.5 10.05l2 2.8M6.5 10.05l-2 2.8M5.6 7.25l-3.3-1" />
  </>,
);
export const BallIcon = glyph(
  "BallIcon",
  <>
    <circle cx="8" cy="8" r="6" />
    <path d="M2 8h12M8 2v12M3.75 3.75c2 2.5 2 6 0 8.5M12.25 3.75c-2 2.5-2 6 0 8.5" />
  </>,
);
export const TargetIcon = glyph(
  "TargetIcon",
  <>
    <circle cx="8" cy="8" r="6" />
    <circle cx="8" cy="8" r="3" />
    <Dot cx={8} cy={8} />
  </>,
);
export const PawIcon = glyph(
  "PawIcon",
  <>
    <circle cx="2.75" cy="7" r="1.1" />
    <circle cx="6" cy="3.5" r="1.1" />
    <circle cx="10" cy="3.5" r="1.1" />
    <circle cx="13.25" cy="7" r="1.1" />
    <path d="M8 7.25c2 0 3.75 2.35 3.75 4.25a1.75 1.75 0 0 1-2.4 1.6 3.6 3.6 0 0 0-2.7 0 1.75 1.75 0 0 1-2.4-1.6C4.25 9.6 6 7.25 8 7.25Z" />
  </>,
);
export const PillIcon = glyph(
  "PillIcon",
  <g transform="rotate(-45 8 8)">
    <rect x="1.5" y="5" width="13" height="6" rx="3" />
    <path d="M8 5v6" />
  </g>,
);
export const ChatIcon = glyph(
  "ChatIcon",
  <path d="M3.75 2.5h8.5a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H8l-3.25 2.75V11.5h-1a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2Z" />,
);
export const PhoneIcon = glyph(
  "PhoneIcon",
  <>
    <rect x="4.25" y="1.75" width="7.5" height="12.5" rx="1.75" />
    <path d="M7.25 11.75h1.5" />
  </>,
);
export const TvIcon = glyph(
  "TvIcon",
  <>
    <rect x="1.75" y="2.75" width="12.5" height="8.5" rx="1.75" />
    <path d="M5.25 13.75h5.5" />
  </>,
);
export const WalletIcon = glyph(
  "WalletIcon",
  <>
    <path d="M12.25 5.25V3.5a1.25 1.25 0 0 0-1.25-1.25H3.25a1.5 1.5 0 0 0 0 3h9.5a1.5 1.5 0 0 1 1.5 1.5v5.5a1.5 1.5 0 0 1-1.5 1.5h-9.5a1.5 1.5 0 0 1-1.5-1.5v-8.5" />
    <Dot cx={11.25} cy={9.5} />
  </>,
);
export const BagIcon = glyph(
  "BagIcon",
  <path d="M3.25 5h9.5l.75 7.6a1.5 1.5 0 0 1-1.5 1.65H4a1.5 1.5 0 0 1-1.5-1.65ZM5.5 7.25v-3a2.5 2.5 0 0 1 5 0v3" />,
);
export const CarIcon = glyph(
  "CarIcon",
  <>
    <path d="M2.75 7.25 4 4a1.5 1.5 0 0 1 1.4-1h5.2A1.5 1.5 0 0 1 12 4l1.25 3.25M3 7.25h10a1.25 1.25 0 0 1 1.25 1.25v3.25H1.75V8.5A1.25 1.25 0 0 1 3 7.25ZM3.25 11.75v1.5M12.75 11.75v1.5" />
    <Dot cx={4.5} cy={9.5} />
    <Dot cx={11.5} cy={9.5} />
  </>,
);

// --- Health -------------------------------------------------------------------
export const HeartIcon = glyph(
  "HeartIcon",
  <path d="M8 13.5C4.5 11 2 8.8 2 6.1A3.1 3.1 0 0 1 8 4.7a3.1 3.1 0 0 1 6 1.4c0 2.7-2.5 4.9-6 7.4Z" />,
);
export const FlameIcon = glyph(
  "FlameIcon",
  <path d="M8.5 1.75c.3 2.6 4 4 4 7.5a4.5 4.5 0 0 1-9 0c0-1.6.8-2.7 1.8-3.5.1 1.2.6 1.9 1.4 2.2-.2-2.4.4-4.7 1.8-6.2Z" />,
);
export const StepsIcon = glyph(
  "StepsIcon",
  <>
    <path d="M3 5.25C3 3.5 3.8 2.25 5 2.25S7 3.5 7 5.25 6.5 8 6.5 8h-3S3 7 3 5.25ZM3.7 10h2.6v.7a1.3 1.3 0 0 1-2.6 0Z" />
    <path d="M9 7.25C9 5.5 9.8 4.25 11 4.25s2 1.25 2 3S12.5 10 12.5 10h-3S9 9 9 7.25ZM9.7 12h2.6v.7a1.3 1.3 0 0 1-2.6 0Z" />
  </>,
);
export const TimerIcon = glyph(
  "TimerIcon",
  <>
    <circle cx="8" cy="9" r="5" />
    <path d="M8 6.5V9M6.5 1.75h3M12.25 4.25l.75.75" />
  </>,
);
export const GaugeIcon = glyph(
  "GaugeIcon",
  <path d="M3.4 12.25a6 6 0 1 1 9.2 0M8 9l2.5-3" />,
);
export const BedIcon = glyph(
  "BedIcon",
  <path d="M1.75 3.5v9.5M1.75 11h12.5M14.25 13V9.5a2 2 0 0 0-2-2H6.5V11M4.1 7.75h.01" />,
);
export const SunriseIcon = glyph(
  "SunriseIcon",
  <path d="M1.75 13.5h12.5M4.5 10.75a3.5 3.5 0 0 1 7 0M8 1.75v3M6.5 3.1 8 1.6l1.5 1.5M2.8 6.25l1 1M13.2 6.25l-1 1" />,
);
export const EyeIcon = glyph(
  "EyeIcon",
  <>
    <path d="M1.5 8S4 3.75 8 3.75 14.5 8 14.5 8 12 12.25 8 12.25 1.5 8 1.5 8Z" />
    <circle cx="8" cy="8" r="1.75" />
  </>,
);
export const DeepSleepIcon = glyph(
  "DeepSleepIcon",
  <path d="M12.5 10.5A5.5 5.5 0 1 1 6 3.25a4.5 4.5 0 0 0 6.5 7.25ZM10 2.25h3.25L10 6h3.25" />,
);
export const DreamIcon = glyph(
  "DreamIcon",
  <>
    <path d="M4.75 10.5a2.75 2.75 0 0 1 0-5.5 3.6 3.6 0 0 1 6.7-.4 3 3 0 0 1 .05 5.9Z" />
    <Dot cx={5} cy={13} r={1.1} />
    <Dot cx={2.75} cy={14.5} r={0.7} />
  </>,
);
export const ScoreIcon = glyph(
  "ScoreIcon",
  <path d="M8 2a6 6 0 1 1-5.7 4.1M5.75 8.25l1.6 1.6 3-3.35" />,
);
export const GrainIcon = glyph(
  "GrainIcon",
  <path d="M8 14.25V5M8 5C6.5 4 6.5 2.5 8 1.5 9.5 2.5 9.5 4 8 5ZM8 9C5.5 9 4.25 7.75 4.25 5.5 6.5 5.5 8 6.75 8 9ZM8 9c2.5 0 3.75-1.25 3.75-3.5C9.5 5.5 8 6.75 8 9ZM8 13c-2.5 0-3.75-1.25-3.75-3.5C6.5 9.5 8 10.75 8 13ZM8 13c2.5 0 3.75-1.25 3.75-3.5C9.5 9.5 8 10.75 8 13Z" />,
);
export const DropletIcon = glyph(
  "DropletIcon",
  <path d="M8 1.75c2.5 2.9 4.25 5 4.25 7.5a4.25 4.25 0 0 1-8.5 0c0-2.5 1.75-4.6 4.25-7.5Z" />,
);
export const HalfDropletIcon = glyph(
  "HalfDropletIcon",
  <path d="M8 1.75c2.5 2.9 4.25 5 4.25 7.5a4.25 4.25 0 0 1-8.5 0c0-2.5 1.75-4.6 4.25-7.5ZM4 8.75h8" />,
);
export const LeafIcon = glyph(
  "LeafIcon",
  <path d="M2.5 13.5 8.5 7.5M4 12C2.25 7.5 5.5 3 13.5 2.5 13.5 10.5 9 14 4 12Z" />,
);
export const CubeIcon = glyph(
  "CubeIcon",
  <path d="M8 1.75 13.5 4.75v6.5L8 14.25l-5.5-3v-6.5ZM2.5 4.75 8 7.75l5.5-3M8 7.75v6.5" />,
);
export const ShakerIcon = glyph(
  "ShakerIcon",
  <path d="M5 5.5 4 13a1.25 1.25 0 0 0 1.25 1.25h5.5A1.25 1.25 0 0 0 12 13l-1-7.5M4.75 5.5a3.25 3.25 0 0 1 6.5 0ZM8 3.75h.01M5 9h6" />,
);
export const BarcodeIcon = glyph(
  "BarcodeIcon",
  <path d="M1.75 5V3.25A1.5 1.5 0 0 1 3.25 1.75H5M11 1.75h1.75a1.5 1.5 0 0 1 1.5 1.5V5M14.25 11v1.75a1.5 1.5 0 0 1-1.5 1.5H11M5 14.25H3.25a1.5 1.5 0 0 1-1.5-1.5V11M4.75 5v6M7 5v6M9 5v6M11.25 5v6" />,
);
const mouths = [
  "M5.25 11.25a3 3 0 0 1 5.5 0",
  "M5.5 10.75a4 4 0 0 1 5 0",
  "M5.5 10.25h5",
  "M5.5 9.75a4 4 0 0 0 5 0",
  "M5 9.25a3.1 3.1 0 0 0 6 0Z",
];
/** A face for a 1–5 mood, from very low to great. */
export function MoodIcon({
  level,
  size = 16,
}: {
  level: number;
  size?: number;
}) {
  return (
    <svg
      viewBox="0 0 16 16"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="8" cy="8" r="6.5" />
      <path d={mouths[level - 1]} />
      <Dot cx={5.9} cy={6.4} r={0.8} />
      <Dot cx={10.1} cy={6.4} r={0.8} />
    </svg>
  );
}
/** A battery charged to a 1–5 level. */
export function EnergyIcon({
  level,
  size = 16,
}: {
  level: number;
  size?: number;
}) {
  return (
    <svg
      viewBox="0 0 16 16"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="1" y="4.5" width="12" height="7" rx="2" />
      <path d="M15 7v2" />
      <rect
        x="2.6"
        y="6.1"
        width={(level / 5) * 8.8}
        height="3.8"
        rx="0.8"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
}

/** What people can choose to show for something they create. */
export const itemIcons = {
  clock: ClockIcon,
  number: NumberIcon,
  check: CheckIcon,
  star: RatingIcon,
  target: TargetIcon,
  tag: LabelIcon,
  pulse: ActivityIcon,
  steps: StepsIcon,
  dumbbell: DumbbellIcon,
  bike: BikeIcon,
  swim: SwimIcon,
  ball: BallIcon,
  mountain: MountainIcon,
  heart: HeartIcon,
  flame: FlameIcon,
  bolt: TriggerIcon,
  sun: SunIcon,
  moon: MoonIcon,
  bed: BedIcon,
  smile: SmileIcon,
  leaf: LeafIcon,
  paw: PawIcon,
  droplet: DropletIcon,
  coffee: CoffeeIcon,
  wine: WineIcon,
  meal: MealIcon,
  pill: PillIcon,
  book: BookIcon,
  learning: LearningIcon,
  pencil: PencilIcon,
  code: CodeIcon,
  briefcase: WorkIcon,
  money: WalletIcon,
  bag: BagIcon,
  home: HomeIcon,
  car: CarIcon,
  people: UserIcon,
  chat: ChatIcon,
  phone: PhoneIcon,
  tv: TvIcon,
  game: GameIcon,
  play: PlayIcon,
  music: MusicIcon,
  palette: PaletteIcon,
  camera: CameraIcon,
};
