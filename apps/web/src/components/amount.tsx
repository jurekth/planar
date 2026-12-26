import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  roundAmount,
  duration,
  formatNumber,
  readFigure,
} from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import { MinusIcon, PlusIcon } from "@newfront/ui/components/icons";
import { Slider } from "@newfront/ui/components/slider";

/**
 * A figure that turns into text to type in when focused. It reports undefined while
 * empty or unreadable, and keeps the form from being submitted until it is fixed.
 */
export function FigureInput({
  value,
  onChange,
  time = false,
  min = 0,
  max,
  label,
  placeholder = "0",
  required,
  autoFocus,
  onProblem,
}: {
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  /** Minutes, shown and typed as a duration. */
  time?: boolean;
  min?: number;
  max: number;
  label: string;
  placeholder?: string;
  required?: boolean;
  autoFocus?: boolean;
  /** Told why the text can't be used, or undefined once it can. */
  onProblem?: (problem: string | undefined) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState<string>();
  const format = time ? duration : formatNumber;
  const limits = { time, min, max };
  const unusable =
    typed === undefined ? undefined : readFigure(typed, limits).problem;
  // Unusable text reports no value, so a value means it was set some other way since.
  const problem = value === undefined ? unusable : undefined;
  const text = unusable && !problem ? undefined : typed;
  useEffect(() => input.current!.setCustomValidity(problem ?? ""), [problem]);
  function type(typed: string) {
    const { value, problem } = readFigure(typed, limits);
    setTyped(typed);
    onProblem?.(problem);
    onChange(value);
  }
  return (
    <input
      ref={input}
      className="figure-input"
      aria-label={label}
      aria-invalid={!!problem}
      title={problem}
      inputMode={time ? "text" : "decimal"}
      autoComplete="off"
      placeholder={placeholder}
      required={required}
      autoFocus={autoFocus}
      value={text ?? (value === undefined ? "" : format(value))}
      onFocus={(e) => e.target.select()}
      onChange={(e) => type(e.target.value)}
      onBlur={() => {
        if (!problem) setTyped(undefined);
      }}
    />
  );
}

/** A large figure to type, nudge or slide. */
export function Amount({
  value,
  onChange,
  label,
  unit,
  time = false,
  reach: usual,
  step,
  max,
  mark,
  disabled = false,
  children,
}: {
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  label: string;
  unit?: string | null;
  time?: boolean;
  /** Where the slider ends, unless the value lies beyond. */
  reach: number;
  step: number;
  max: number;
  /** A value worth recognizing on the track. */
  mark?: number;
  disabled?: boolean;
  /** Shown under the figure. */
  children?: ReactNode;
}) {
  const [reach, setReach] = useState(usual);
  const [problem, setProblem] = useState<string>();
  const current = value ?? 0;
  // Only grows, so the track holds still while it is dragged.
  if (current > reach) setReach(current);
  const end = Math.min(max, reach);
  const text = (n: number) =>
    time ? duration(n) : formatNumber(n) + (unit ? " " + unit : "");
  const steps = roundAmount(current / step);
  const nudge = (to: number) =>
    onChange(Math.min(max, Math.max(0, roundAmount(to * step))));
  return (
    <div className="amount">
      <div className="amount-figure">
        <Button
          size="icon-lg"
          variant="secondary"
          aria-label={"Less " + label.toLowerCase()}
          disabled={disabled || value === 0 || (time && !current)}
          onClick={() => nudge(Math.ceil(steps) - 1)}
        >
          <MinusIcon />
        </Button>
        <div>
          <label>
            <FigureInput
              label={label}
              value={value}
              onChange={(n) => onChange(n === undefined ? n : roundAmount(n))}
              time={time}
              max={max}
              placeholder={time ? "0m" : "0"}
              onProblem={setProblem}
            />
            {unit && <span>{unit}</span>}
          </label>
          <small role="status" data-problem={value === undefined && !!problem}>
            {(value === undefined && problem) || children}
          </small>
        </div>
        <Button
          size="icon-lg"
          variant="secondary"
          aria-label={"More " + label.toLowerCase()}
          disabled={disabled || current >= max}
          onClick={() => nudge(Math.floor(steps) + 1)}
        >
          <PlusIcon />
        </Button>
      </div>
      {end > 0 && (
        <Slider
          size="lg"
          aria-label={label}
          value={current}
          onValueChange={(n) => onChange(Math.min(max, roundAmount(n)))}
          max={end}
          step={step}
          disabled={disabled}
          text={text}
        >
          {mark !== undefined && mark < end && (
            <i
              className="amount-mark"
              data-passed={current >= mark}
              style={{ left: (mark / end) * 100 + "%" }}
            />
          )}
        </Slider>
      )}
    </div>
  );
}
