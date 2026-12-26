import { CheckIcon } from "@newfront/ui/components/icons";
import {
  useEffect,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  Switch as NativeSwitch,
  TextInput,
  View,
} from "react-native";
import { done, tick } from "../lib/haptics";
import { useReducedMotion } from "../lib/motion";
import { faded, useTheme } from "../lib/theme";
import { Icon, type IconSource } from "./icon";
import { Press } from "./press";
import { fonts, Text } from "./text";

export function Button({
  label,
  icon,
  onPress,
  variant = "primary",
  size = "regular",
  disabled = false,
  accessibilityLabel,
}: {
  label: string;
  icon?: IconSource;
  onPress: () => void;
  /** `plain` has no fill until pressed. */
  variant?: "primary" | "secondary" | "plain" | "danger";
  size?: "regular" | "small";
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  const theme = useTheme();
  const look = {
    primary: { color: theme.onPrimary, backgroundColor: theme.primary },
    secondary: { color: theme.foreground, backgroundColor: theme.control },
    plain: { color: theme.muted, backgroundColor: "transparent" },
    danger: { color: theme.danger, backgroundColor: "transparent" },
  }[variant];
  const small = size === "small";
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={small ? 6 : 0}
      onPress={onPress}
      style={(pressed) => [
        styles.button,
        small && styles.small,
        { backgroundColor: look.backgroundColor },
        pressed &&
          (variant === "primary"
            ? styles.dimmed
            : { backgroundColor: theme.pressed }),
        disabled && styles.disabled,
      ]}
    >
      {icon && <Icon of={icon} size={small ? 16 : 18} color={look.color} />}
      <Text
        numberOfLines={1}
        size={small ? "mini" : "small"}
        weight="medium"
        color={look.color}
        style={styles.shrink}
      >
        {label}
      </Text>
    </Press>
  );
}

export function IconButton({
  label,
  icon,
  onPress,
  size = 20,
  filled = false,
  color,
  disabled = false,
}: {
  label: string;
  icon: IconSource;
  onPress: () => void;
  /** Of the icon. The button itself stays large enough to hit. */
  size?: number;
  /** Shows a fill before it is pressed. */
  filled?: boolean;
  color?: string;
  disabled?: boolean;
}) {
  const theme = useTheme();
  return (
    <Press
      depth={0.9}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={4}
      onPress={onPress}
      style={(pressed) => [
        styles.iconButton,
        (pressed || filled) && {
          backgroundColor: pressed ? theme.pressed : theme.control,
        },
        disabled && styles.disabled,
      ]}
    >
      <Icon of={icon} size={size} color={color ?? theme.foreground} />
    </Press>
  );
}

export function Field({ style, ...props }: ComponentProps<typeof TextInput>) {
  const theme = useTheme();
  return (
    <TextInput
      placeholderTextColor={theme.muted}
      cursorColor={theme.foreground}
      selectionColor={faded(theme.foreground, 0.25)}
      style={[
        styles.field,
        props.multiline && styles.multiline,
        { color: theme.foreground, backgroundColor: theme.control },
        style,
      ]}
      {...props}
    />
  );
}

/** A setting's name with its control on the right. */
export function Row({
  label,
  note,
  children,
}: {
  label: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.rowLabel}>
        <Text>{label}</Text>
        {note && (
          <Text size="mini" tone="muted">
            {note}
          </Text>
        )}
      </View>
      {children}
    </View>
  );
}

export function Switch({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  const theme = useTheme();
  return (
    <NativeSwitch
      accessibilityLabel={label}
      value={value}
      onValueChange={onChange}
      disabled={disabled}
      trackColor={{ false: theme.pressed, true: theme.primary }}
      thumbColor={value ? theme.onPrimary : "#ffffff"}
    />
  );
}

export function Checkbox({
  label,
  checked,
  onChange,
  color,
  round = false,
  disabled = false,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  color?: string;
  round?: boolean;
  disabled?: boolean;
}) {
  const theme = useTheme();
  const fill = color ?? theme.primary;
  return (
    <Press
      depth={0.85}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      hitSlop={12}
      onPress={() => {
        (checked ? tick : done)();
        onChange(!checked);
      }}
      style={() => [
        styles.checkbox,
        round && styles.round,
        { borderColor: checked ? fill : (color ?? theme.handle) },
        checked && { backgroundColor: fill },
        disabled && styles.disabled,
      ]}
    >
      {checked && (
        <Icon
          of={CheckIcon}
          size={15}
          color={color ? theme.background : theme.onPrimary}
        />
      )}
    </Press>
  );
}

const segmentInset = 3;
/** One choice out of a few, always visible. */
export function Segmented<Value extends string>({
  label,
  options,
  value,
  onChange,
  disabled = false,
  width,
}: {
  label: string;
  options: readonly {
    value: Value;
    label: string;
    icon?: IconSource;
    /** Full name, where the label is short. */
    name?: string;
    disabled?: boolean;
  }[];
  value: Value;
  onChange: (value: Value) => void;
  disabled?: boolean;
  /** Where it stands beside something. On its own it fills the row. */
  width?: number;
}) {
  const theme = useTheme();
  const reduced = useReducedMotion();
  const at = options.findIndex((option) => option.value === value);
  const [thumb] = useState(() => new Animated.Value(at));
  const [track, setTrack] = useState(0);
  const step = (track - 2 * segmentInset) / options.length;
  useEffect(() => {
    if (at < 0) return;
    if (reduced) return thumb.setValue(at);
    Animated.spring(thumb, {
      toValue: at,
      stiffness: 420,
      damping: 36,
      useNativeDriver: true,
    }).start();
  }, [thumb, at, reduced]);
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      onLayout={({ nativeEvent }) => setTrack(nativeEvent.layout.width)}
      style={[styles.segmented, { width, backgroundColor: theme.control }]}
    >
      {at >= 0 && track > 0 && (
        <Animated.View
          style={[
            styles.thumb,
            {
              width: step,
              backgroundColor: theme.thumb,
              transform: [{ translateX: Animated.multiply(thumb, step) }],
            },
          ]}
        />
      )}
      {options.map((option) => {
        const chosen = option.value === value;
        const off = disabled || !!option.disabled;
        const color = chosen ? theme.foreground : theme.muted;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.name ?? option.label}
            accessibilityState={{ checked: chosen, disabled: off }}
            disabled={off}
            onPress={() => {
              if (chosen) return;
              tick();
              onChange(option.value);
            }}
            style={[styles.segment, off && !chosen && styles.disabled]}
          >
            {option.icon && <Icon of={option.icon} size={16} color={color} />}
            {!!option.label && (
              <Text size="mini" weight="medium" numberOfLines={1} color={color}>
                {option.label}
              </Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

/** A small rounded button for one of many choices or links, side by side. */
export function Chip({
  label,
  icon,
  selected = false,
  color,
  onPress,
  accessibilityLabel,
  disabled = false,
}: {
  label: string;
  icon?: IconSource;
  selected?: boolean;
  /** Tints it. */
  color?: string;
  onPress: () => void;
  accessibilityLabel?: string;
  disabled?: boolean;
}) {
  const theme = useTheme();
  const text = selected ? theme.onPrimary : (color ?? theme.foreground);
  return (
    <Press
      depth={0.95}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      hitSlop={4}
      onPress={onPress}
      style={(pressed) => [
        styles.chip,
        {
          backgroundColor: selected
            ? theme.primary
            : pressed
              ? theme.pressed
              : color
                ? faded(color, 0.14)
                : theme.control,
        },
        disabled && styles.disabled,
      ]}
    >
      {icon && <Icon of={icon} size={16} color={text} />}
      <Text
        size="mini"
        weight="medium"
        numberOfLines={1}
        color={text}
        style={styles.shrink}
      >
        {label}
      </Text>
    </Press>
  );
}

export function Problem({ children }: { children: ReactNode }) {
  return (
    <Text accessibilityLiveRegion="polite" tone="danger">
      {children}
    </Text>
  );
}

export function Loading({ label }: { label: string }) {
  const { muted } = useTheme();
  return (
    <View style={styles.center}>
      <ActivityIndicator color={muted} accessibilityLabel={label} />
    </View>
  );
}

/** Takes the place of something that couldn't load. */
export function Failure({
  title,
  onRetry,
}: {
  title: string;
  onRetry: () => void;
}) {
  return (
    <View style={styles.center}>
      <Text size="section" weight="semibold" align="center">
        {title}
      </Text>
      <Text tone="muted" align="center">
        Check your connection and try again.
      </Text>
      <Button label="Try again" variant="secondary" onPress={onRetry} />
    </View>
  );
}

const styles = StyleSheet.create({
  shrink: { flexShrink: 1 },
  center: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    padding: 24,
  },
  button: {
    flexDirection: "row",
    minHeight: 48,
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  small: { minHeight: 36, gap: 6, paddingHorizontal: 12, borderRadius: 12 },
  dimmed: { opacity: 0.85 },
  disabled: { opacity: 0.45 },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  field: {
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 14,
    fontFamily: fonts.normal,
    fontSize: 15.5,
  },
  multiline: {
    minHeight: 96,
    paddingVertical: 12,
    textAlignVertical: "top",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    minHeight: 44,
  },
  rowLabel: { flexShrink: 1, gap: 2 },
  checkbox: {
    width: 22,
    height: 22,
    borderWidth: 1.5,
    borderRadius: 7,
    alignItems: "center",
    justifyContent: "center",
  },
  round: { borderRadius: 11 },
  segmented: {
    flexDirection: "row",
    padding: segmentInset,
    borderRadius: 14,
  },
  thumb: {
    position: "absolute",
    top: segmentInset,
    bottom: segmentInset,
    left: segmentInset,
    borderRadius: 11,
  },
  segment: {
    flex: 1,
    flexDirection: "row",
    gap: 6,
    minHeight: 34,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
  },
});
