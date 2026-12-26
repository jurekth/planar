import {
  duration,
  formatNumber,
  readFigure,
  roundAmount,
} from "@newfront/domain";
import { MinusIcon, PlusIcon } from "@newfront/ui/components/icons";
import { useState, type ReactNode } from "react";
import {
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextStyle,
} from "react-native";
import { faded, useTheme } from "../lib/theme";
import { IconButton } from "./controls";
import { Scrub } from "./scrub";
import { fonts, Text } from "./text";

/**
 * A figure that turns into text to type in when focused. It reports undefined while
 * empty or unreadable.
 */
export function FigureInput({
  value,
  onChange,
  time = false,
  min = 0,
  max,
  label,
  placeholder = "0",
  autoFocus,
  onProblem,
  onSubmit,
  style,
}: {
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  /** Minutes, shown and typed as a duration. */
  time?: boolean;
  min?: number;
  max: number;
  label: string;
  placeholder?: string;
  autoFocus?: boolean;
  /** Told why the text can't be used, or undefined once it can. */
  onProblem?: (problem: string | undefined) => void;
  onSubmit?: () => void;
  style?: StyleProp<TextStyle>;
}) {
  const theme = useTheme();
  const [typed, setTyped] = useState<string>();
  const format = time ? duration : formatNumber;
  const limits = { time, min, max };
  const unusable =
    typed === undefined ? undefined : readFigure(typed, limits).problem;
  // Unusable text reports no value, so a value means it was set some other way since.
  const problem = value === undefined ? unusable : undefined;
  const text = unusable && !problem ? undefined : typed;
  return (
    <TextInput
      accessibilityLabel={label}
      accessibilityHint={problem}
      keyboardType={time ? "default" : min < 0 ? "numeric" : "decimal-pad"}
      autoCapitalize="none"
      autoCorrect={false}
      selectTextOnFocus
      autoFocus={autoFocus}
      placeholder={placeholder}
      placeholderTextColor={theme.muted}
      cursorColor={theme.foreground}
      selectionColor={faded(theme.foreground, 0.25)}
      returnKeyType="done"
      onSubmitEditing={onSubmit}
      value={text ?? (value === undefined ? "" : format(value))}
      onChangeText={(typed) => {
        const { value, problem } = readFigure(typed, limits);
        setTyped(typed);
        onProblem?.(problem);
        onChange(value);
      }}
      onBlur={() => {
        if (!problem) setTyped(undefined);
      }}
      style={[
        styles.figure,
        {
          color: problem ? theme.danger : theme.foreground,
          backgroundColor: theme.control,
        },
        style,
      ]}
    />
  );
}

/** Drag anywhere along the track. */
export function Slider({
  label,
  value,
  onChange,
  min = 0,
  max,
  step,
  text = String,
  color,
  mark,
  disabled = false,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max: number;
  step: number;
  /** Reads the value aloud with its unit. */
  text?: (value: number) => string;
  color?: string;
  /** A value worth recognizing on the track. */
  mark?: number;
  disabled?: boolean;
}) {
  const theme = useTheme();
  const clamp = (n: number) => Math.min(max, Math.max(min, roundAmount(n)));
  const part = (n: number) => (max > min ? (clamp(n) - min) / (max - min) : 0);
  const fill = color ?? theme.primary;
  return (
    <Scrub
      label={label}
      reading={text(value)}
      onStep={(by) => onChange(clamp(value + by * step))}
      disabled={disabled}
      onScrub={({ x }) => {
        const next = clamp(min + Math.round((x * (max - min)) / step) * step);
        if (next !== value) onChange(next);
      }}
      style={[styles.slider, disabled && styles.disabled]}
    >
      <View style={[styles.track, { backgroundColor: theme.control }]}>
        <View
          style={[
            styles.filled,
            { width: `${part(value) * 100}%`, backgroundColor: fill },
          ]}
        />
        {mark !== undefined && mark < max && (
          <View
            style={[
              styles.mark,
              {
                left: `${part(mark) * 100}%`,
                backgroundColor: value >= mark ? theme.background : theme.muted,
              },
            ]}
          />
        )}
      </View>
      <View
        style={[
          styles.thumb,
          { left: `${part(value) * 100}%`, borderColor: fill },
        ]}
      />
    </Scrub>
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
  color,
  disabled = false,
  onSubmit,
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
  color?: string;
  disabled?: boolean;
  onSubmit?: () => void;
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
  const wrong = value === undefined ? problem : undefined;
  return (
    <View style={styles.amount}>
      <View style={styles.amountRow}>
        <IconButton
          filled
          icon={MinusIcon}
          label={"Less " + label.toLowerCase()}
          disabled={disabled || value === 0 || (time && !current)}
          onPress={() => nudge(Math.ceil(steps) - 1)}
        />
        <View style={styles.amountFigure}>
          <FigureInput
            label={label}
            value={value}
            onChange={(n) => onChange(n === undefined ? n : roundAmount(n))}
            time={time}
            max={max}
            placeholder={time ? "0m" : "0"}
            onProblem={setProblem}
            onSubmit={onSubmit}
            style={styles.large}
          />
          {unit && (
            <Text size="section" tone="muted">
              {unit}
            </Text>
          )}
        </View>
        <IconButton
          filled
          icon={PlusIcon}
          label={"More " + label.toLowerCase()}
          disabled={disabled || current >= max}
          onPress={() => nudge(Math.floor(steps) + 1)}
        />
      </View>
      {wrong ? (
        <Text size="mini" tone="danger" align="center">
          {wrong}
        </Text>
      ) : typeof children === "string" ? (
        <Text size="mini" tone="muted" align="center">
          {children}
        </Text>
      ) : (
        children
      )}
      {end > 0 && (
        <Slider
          label={label}
          value={current}
          onChange={(n) => onChange(Math.min(max, n))}
          max={end}
          step={step}
          color={color}
          mark={mark}
          disabled={disabled}
          text={text}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  figure: {
    minWidth: 84,
    minHeight: 40,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 13,
    fontSize: 16,
    textAlign: "right",
  },
  slider: { height: 40 },
  disabled: { opacity: 0.45 },
  track: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 15,
    height: 10,
    borderRadius: 5,
    overflow: "hidden",
  },
  filled: { height: 10 },
  mark: { position: "absolute", top: 3, width: 4, height: 4, borderRadius: 2 },
  thumb: {
    position: "absolute",
    top: 8,
    width: 24,
    height: 24,
    marginLeft: -12,
    borderWidth: 3,
    borderRadius: 12,
    backgroundColor: "#ffffff",
  },
  amount: { gap: 8 },
  amountRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  amountFigure: {
    flex: 1,
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "center",
    gap: 6,
  },
  large: {
    minWidth: 60,
    paddingHorizontal: 4,
    backgroundColor: "transparent",
    fontSize: 40,
    fontFamily: fonts.semibold,
    textAlign: "center",
  },
});
