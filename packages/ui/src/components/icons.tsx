import type { ReactNode, SVGProps } from "react";

// Ayumi's icon set. Every glyph is drawn on a 16px grid with a 1.5 stroke, round caps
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
export const DisplayIcon = glyph(
  "DisplayIcon",
  <>
    <path d="M2.5 5h6M11.5 5h2M2.5 11h2M7.5 11h6" />
    <circle cx="10" cy="5" r="1.5" />
    <circle cx="6" cy="11" r="1.5" />
  </>,
);
export const SidebarIcon = glyph(
  "SidebarIcon",
  <>
    <rect x="2" y="3" width="12" height="10" rx="2.5" />
    <path d="M6.25 3v10" />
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
export const LinkIcon = glyph(
  "LinkIcon",
  <>
    <path d="M6.75 9.25a2.5 2.5 0 0 0 3.5 0l2-2a2.5 2.5 0 0 0-3.5-3.5l-.5.5" />
    <path d="M9.25 6.75a2.5 2.5 0 0 0-3.5 0l-2 2a2.5 2.5 0 0 0 3.5 3.5l.5-.5" />
  </>,
);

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
export const TestIcon = glyph(
  "TestIcon",
  <>
    <path d="M2.5 4.25l1.25 1.25L6 3M2.5 10.25l1.25 1.25L6 9" />
    <path d="M8.75 4.5h4.75M8.75 10.5h4.75" />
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
export const LogOutIcon = glyph(
  "LogOutIcon",
  <path d="M6.5 13.5h-2a1.5 1.5 0 0 1-1.5-1.5V4a1.5 1.5 0 0 1 1.5-1.5h2M10.5 11l3-3-3-3M13.5 8h-7" />,
);
