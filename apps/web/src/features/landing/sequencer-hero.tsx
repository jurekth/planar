import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import type { ItemColor } from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import {
  BookIcon,
  DumbbellIcon,
  LearningIcon,
  PauseIcon,
  PlayIcon,
  SleepIcon,
  SmileIcon,
  StepsIcon,
  YogaIcon,
} from "@newfront/ui/components/icons";
import type { HeroProps } from "./landing-page";
import { sampleYear, type SampleDay } from "./sample";
import { still } from "./still";
import "./concept.css";
import "./sequencer-hero.css";

type Voice = (audio: AudioContext, out: AudioNode, level: number) => void;
/** Notes that sound well in any order. */
const scale = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3];

/** A tone that starts at once and fades. */
function tone(
  audio: AudioContext,
  out: AudioNode,
  {
    pitch,
    to = pitch,
    type = "sine",
    volume,
    length,
  }: {
    pitch: number;
    to?: number;
    type?: OscillatorType;
    volume: number;
    length: number;
  },
) {
  const now = audio.currentTime;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(pitch, now);
  oscillator.frequency.exponentialRampToValueAtTime(to, now + length * 0.4);
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
  oscillator.connect(gain).connect(out);
  oscillator.start(now);
  oscillator.stop(now + length);
}

type Row = {
  id: string;
  label: string;
  icon: typeof SleepIcon;
  color: ItemColor;
  /** From 0 for a day without it to 1. */
  level: (day: SampleDay) => number;
  voice: Voice;
};
const share = (value: number, low: number, high: number) =>
  Math.max(0, Math.min(1, (value - low) / (high - low)));
const rows: Row[] = [
  {
    id: "mood",
    label: "Mood",
    icon: SmileIcon,
    color: "pink",
    level: (day) => day.mood / 5,
    // The melody: a better day is a higher note.
    voice: (audio, out, level) =>
      tone(audio, out, {
        pitch: 2 * scale[Math.round(level * 5) + 1]!,
        type: "triangle",
        volume: 0.13,
        length: 0.7,
      }),
  },
  {
    id: "reading",
    label: "Reading",
    icon: BookIcon,
    color: "blue",
    level: (day) => share(day.reading, 0, 45),
    voice: (audio, out, level) =>
      tone(audio, out, {
        pitch: scale[4]!,
        volume: 0.1 + level * 0.1,
        length: 0.9,
      }),
  },
  {
    id: "learning",
    label: "Learning",
    icon: LearningIcon,
    color: "teal",
    level: (day) => share(day.learning, 0, 75),
    voice: (audio, out, level) =>
      tone(audio, out, {
        pitch: scale[2]!,
        volume: 0.1 + level * 0.1,
        length: 0.9,
      }),
  },
  {
    id: "meditation",
    label: "Meditation",
    icon: YogaIcon,
    color: "green",
    level: (day) => day.meditation,
    voice: (audio, out) => {
      tone(audio, out, { pitch: scale[7]! * 2, volume: 0.05, length: 2.4 });
      tone(audio, out, { pitch: scale[0]! * 2, volume: 0.06, length: 2 });
    },
  },
  {
    id: "steps",
    label: "Steps",
    icon: StepsIcon,
    color: "yellow",
    level: (day) => share(day.steps, 1500, 11000),
    voice: (audio, out, level) =>
      tone(audio, out, {
        pitch: 5200,
        to: 3800,
        type: "square",
        volume: 0.006 + level * 0.014,
        length: 0.05,
      }),
  },
  {
    id: "workouts",
    label: "Workouts",
    icon: DumbbellIcon,
    color: "orange",
    level: (day) => (day.training ? share(day.training, -40, 90) : 0),
    voice: (audio, out) =>
      tone(audio, out, { pitch: 150, to: 44, volume: 0.6, length: 0.34 }),
  },
  {
    id: "sleep",
    label: "Sleep",
    icon: SleepIcon,
    color: "purple",
    level: (day) => share(day.asleep, 330, 520),
    voice: (audio, out, level) =>
      tone(audio, out, {
        pitch: scale[level > 0.6 ? 0 : level > 0.4 ? 4 : 3]! / 4,
        type: "triangle",
        volume: 0.24,
        length: 0.42,
      }),
  },
];
const count = 28;
const beat = 210;

/** Four weeks of habits, read from left to right like a drum machine. */
export function SequencerHero({ today, children }: HeroProps) {
  const [levels, setLevels] = useState(() => {
    const days = sampleYear(today).slice(-count);
    return rows.map(({ level }) => days.map(level));
  });
  const [column, setColumn] = useState(() => (still() ? -1 : 0));
  const [audible, setAudible] = useState(false);
  const output = useRef<{ audio: AudioContext; mix: AudioNode }>(undefined);
  const grid = useRef<HTMLDivElement>(null);
  /** The one square Tab stops at. Arrow keys move on from there. */
  const [focus, setFocus] = useState({ row: 0, day: 0 });

  const moving = audible || column >= 0;
  useEffect(() => {
    if (!moving) return;
    const timer = setInterval(
      () => setColumn((column) => (column + 1) % count),
      beat,
    );
    return () => clearInterval(timer);
  }, [moving]);
  useEffect(() => {
    if (!audible || column < 0) return;
    const { audio, mix } = output.current!;
    rows.forEach(({ voice }, i) => {
      const level = levels[i]![column]!;
      if (level) voice(audio, mix, level);
    });
    // Only a new column plays, not a change to the one playing.
  }, [audible, column]);
  useEffect(() => () => void output.current?.audio.close(), []);

  const listen = () => {
    if (!output.current) {
      const audio = new AudioContext();
      const mix = audio.createDynamicsCompressor();
      // A soft echo, half a beat off, gives the dry tones some room.
      const echo = audio.createDelay();
      const fade = audio.createGain();
      echo.delayTime.value = (beat * 1.5) / 1000;
      fade.gain.value = 0.28;
      mix.connect(audio.destination);
      mix.connect(echo).connect(fade).connect(audio.destination);
      fade.connect(echo);
      output.current = { audio, mix };
    }
    if (!audible) {
      void output.current.audio.resume();
      setColumn(0);
    }
    setAudible(!audible);
  };
  const toggle = (row: number, day: number) =>
    setLevels((levels) =>
      levels.with(row, levels[row]!.with(day, levels[row]![day] ? 0 : 0.8)),
    );
  const move = (event: KeyboardEvent) => {
    const [down, right] =
      {
        ArrowUp: [-1, 0],
        ArrowDown: [1, 0],
        ArrowLeft: [0, -1],
        ArrowRight: [0, 1],
      }[event.key] ?? [];
    if (down === undefined || right === undefined) return;
    event.preventDefault();
    const row = Math.max(0, Math.min(rows.length - 1, focus.row + down));
    const day = Math.max(0, Math.min(count - 1, focus.day + right));
    setFocus({ row, day });
    grid.current
      ?.querySelector<HTMLElement>(`[data-cell="${row}-${day}"]`)
      ?.focus();
  };
  return (
    <div className="sequencer-hero">
      <div className="landing-claim">
        <h1>What does a good month sound like?</h1>
        <div>
          <p>
            Four weeks of habits, one column a day. Press Listen to hear them,
            and any square to change the tune.
          </p>
          <div className="landing-actions">
            {children}
            <Button size="lg" variant="secondary" onClick={listen}>
              {audible ? <PauseIcon /> : <PlayIcon />}
              {audible ? "Pause" : "Listen"}
            </Button>
          </div>
        </div>
      </div>
      <div
        ref={grid}
        className="sequencer"
        role="group"
        aria-label="Habits by day"
        onKeyDown={move}
      >
        {rows.map(({ id, label, icon: Icon, color }, row) => (
          <div key={id} data-color={color}>
            <span>
              <Icon size={16} />
              <span>{label}</span>
            </span>
            {levels[row]!.map((level, day) => (
              <button
                key={day}
                type="button"
                data-cell={`${row}-${day}`}
                data-on={level ? "" : undefined}
                data-hit={level && day === column ? "" : undefined}
                data-now={day === column ? "" : undefined}
                aria-pressed={level > 0}
                aria-label={`${label}, day ${day + 1}`}
                tabIndex={focus.row === row && focus.day === day ? 0 : -1}
                style={{ "--level": level } as CSSProperties}
                onFocus={() => setFocus({ row, day })}
                onClick={() => toggle(row, day)}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
