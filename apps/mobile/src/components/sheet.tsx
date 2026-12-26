import { CheckIcon } from "@newfront/ui/components/icons";
import { useRef, useState, type ReactNode } from "react";
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { tick } from "../lib/haptics";
import { useReducedMotion } from "../lib/motion";
import { useTheme } from "../lib/theme";
import { Button, Field, Problem } from "./controls";
import { Icon, type IconSource } from "./icon";
import { Heading, Text } from "./text";

/** How a sheet comes up from the bottom, follows a finger and leaves again. */
function useSlide(onClose: () => void, fixed: boolean) {
  const reduced = useReducedMotion();
  const window = useWindowDimensions().height;
  /** How far it is below its place. */
  const [below] = useState(() => new Animated.Value(reduced ? 0 : window));
  const height = useRef(window);
  const shown = useRef(false);
  const settle = (velocity = 0) =>
    Animated.spring(below, {
      toValue: 0,
      velocity,
      stiffness: 380,
      damping: 38,
      useNativeDriver: true,
    }).start();
  function leave() {
    if (fixed) return settle();
    if (reduced) return onClose();
    Animated.timing(below, {
      toValue: height.current,
      duration: 170,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start(({ finished }) => {
      onClose();
      // It comes back where closing it was refused, or asked about.
      if (finished) requestAnimationFrame(() => settle());
    });
  }
  const latest = useRef({ leave, settle });
  latest.current = { leave, settle };
  const [drag] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, { dx, dy }) =>
        dy > 6 && dy > Math.abs(dx),
      onPanResponderMove: (_, { dy }) => below.setValue(Math.max(0, dy)),
      onPanResponderRelease: (_, { dy, vy }) => {
        if (dy > height.current / 3 || vy > 0.8) {
          tick();
          latest.current.leave();
        } else latest.current.settle(vy);
      },
      onPanResponderTerminate: () => latest.current.settle(),
    }),
  );
  return {
    below,
    drag: drag.panHandlers,
    leave,
    /** Starts from just below the edge once it is known how tall it is. */
    measure(tall: number) {
      height.current = tall;
      if (shown.current) return;
      shown.current = true;
      if (reduced) return;
      below.setValue(tall);
      settle();
    },
  };
}

/** A panel at the bottom that stays above the keyboard and scrolls when it is long. */
export function Sheet({
  title,
  aside,
  footer,
  tall = false,
  step,
  fixed = false,
  onClose,
  children,
}: {
  title: ReactNode;
  aside?: ReactNode;
  /** Stays in view under the scrolling content. */
  footer?: ReactNode;
  /** Takes most of the screen whatever it holds, so that results can come and go. */
  tall?: boolean;
  /** Which of several steps it shows. Each starts at the top. */
  step?: string;
  /** It can't be closed at the moment. */
  fixed?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const theme = useTheme();
  const { top, bottom } = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const slide = useSlide(onClose, fixed);
  return (
    <Modal
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType={useReducedMotion() ? "none" : "fade"}
      onRequestClose={slide.leave}
    >
      <KeyboardAvoidingView
        behavior="padding"
        style={[styles.cover, { paddingTop: top + 24 }]}
      >
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: theme.overlay,
              opacity: slide.below.interpolate({
                inputRange: [0, height / 2],
                outputRange: [1, 0],
                extrapolate: "clamp",
              }),
            },
          ]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={slide.leave}
          style={StyleSheet.absoluteFill}
        />
        <Animated.View
          onLayout={({ nativeEvent }) =>
            slide.measure(nativeEvent.layout.height)
          }
          style={[
            styles.sheet,
            tall && styles.tall,
            {
              backgroundColor: theme.popover,
              transform: [{ translateY: slide.below }],
            },
          ]}
        >
          <View {...slide.drag} style={styles.grip}>
            <View style={[styles.handle, { backgroundColor: theme.handle }]} />
            <View style={styles.head}>
              {typeof title === "string" ? (
                <Heading size="title" numberOfLines={2} style={styles.fill}>
                  {title}
                </Heading>
              ) : (
                <View style={styles.fill}>{title}</View>
              )}
              {typeof aside === "string" ? (
                <Text tone="muted">{aside}</Text>
              ) : (
                aside
              )}
            </View>
          </View>
          <ScrollView
            key={step}
            keyboardShouldPersistTaps="handled"
            style={tall ? styles.fill : styles.shrink}
            contentContainerStyle={[
              styles.body,
              { paddingBottom: footer ? 16 : bottom + 20 },
            ]}
          >
            {children}
          </ScrollView>
          {footer && (
            <View style={[styles.footer, { paddingBottom: bottom + 16 }]}>
              {footer}
            </View>
          )}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** A form to add or change one thing. */
export function Editor({
  title,
  children,
  onClose,
  pending,
  error,
  onSubmit,
  remove,
  archive,
  disabled = false,
  saveLabel = "Save",
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  pending: boolean;
  error: string | null;
  onSubmit: () => void;
  remove?: { label: string; run: () => void; disabled?: boolean };
  archive?: () => void;
  /** The form isn't ready to be saved. */
  disabled?: boolean;
  saveLabel?: string;
}) {
  return (
    <Sheet
      title={title}
      fixed={pending}
      onClose={onClose}
      footer={
        <>
          {error && <Problem>{error}</Problem>}
          <View style={styles.actions}>
            {remove && (
              <Button
                variant="danger"
                label={remove.label}
                disabled={pending || !!remove.disabled}
                onPress={remove.run}
              />
            )}
            {archive && (
              <Button
                variant="plain"
                label="Archive"
                disabled={pending}
                onPress={archive}
              />
            )}
            <View style={styles.fill}>
              <Button
                label={pending ? "Saving…" : saveLabel}
                disabled={pending || disabled}
                onPress={onSubmit}
              />
            </View>
          </View>
        </>
      }
    >
      {children}
    </Sheet>
  );
}

/** Asks before something that can't be taken back. */
export function Confirm({
  title,
  description,
  confirmLabel = "Confirm",
  danger = false,
  pending = false,
  error,
  onConfirm,
  onClose,
  children,
}: {
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  pending?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onClose: () => void;
  children?: ReactNode;
}) {
  return (
    <Sheet
      title={title}
      fixed={pending}
      onClose={onClose}
      footer={
        <>
          {error && <Problem>{error}</Problem>}
          <View style={styles.actions}>
            <View style={styles.fill}>
              <Button variant="secondary" label="Cancel" onPress={onClose} />
            </View>
            <View style={styles.fill}>
              <Button
                variant={danger ? "danger" : "primary"}
                label={confirmLabel}
                disabled={pending}
                onPress={onConfirm}
              />
            </View>
          </View>
        </>
      }
    >
      <Text tone="muted">{description}</Text>
      {children}
    </Sheet>
  );
}

export type Option<Value extends string = string> = {
  value: Value;
  label: string;
  note?: string;
  icon?: IconSource;
  color?: string;
  disabled?: boolean;
};

/** One line of a list that opens, chooses or does something. */
export function OptionRow({
  label,
  note,
  icon,
  color,
  selected,
  danger = false,
  disabled = false,
  onPress,
}: Omit<Option, "value"> & {
  /** Given for a choice, which shows a check mark. */
  selected?: boolean;
  danger?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const text = danger ? theme.danger : theme.foreground;
  return (
    <Pressable
      accessibilityRole={selected === undefined ? "button" : "radio"}
      accessibilityState={{ checked: selected, disabled }}
      disabled={disabled}
      onPress={() => {
        if (selected !== undefined) tick();
        onPress();
      }}
      android_ripple={{ color: theme.pressed, foreground: true }}
      style={[styles.option, disabled && styles.disabled]}
    >
      {icon && <Icon of={icon} size={20} color={color ?? text} />}
      {!icon && color && (
        <View style={[styles.swatch, { backgroundColor: color }]} />
      )}
      <View style={styles.fill}>
        <Text size="body" color={text}>
          {label}
        </Text>
        {note && (
          <Text size="mini" tone="muted">
            {note}
          </Text>
        )}
      </View>
      {selected && <Icon of={CheckIcon} size={20} color={theme.foreground} />}
    </Pressable>
  );
}

/** The actions that belong to one thing. */
export function Menu({
  title,
  actions,
  onClose,
}: {
  title: string;
  actions: (Omit<Option, "value"> & { danger?: boolean; run: () => void })[];
  onClose: () => void;
}) {
  return (
    <Sheet title={title} onClose={onClose}>
      <View style={styles.options}>
        {actions.map(({ run, ...action }) => (
          <OptionRow
            key={action.label}
            {...action}
            onPress={() => {
              onClose();
              run();
            }}
          />
        ))}
      </View>
    </Sheet>
  );
}

const manyOptions = 9;
/** A list to choose from, which can be searched once it is long. */
export function ChoiceSheet<Value extends string>({
  title,
  options,
  value,
  onChoose,
  onClose,
}: {
  title: string;
  options: readonly Option<Value>[];
  /** What is chosen now. An array lets several be chosen, and stays open. */
  value: Value | readonly Value[] | undefined;
  /** Gets the option pressed. */
  onChoose: (value: Value) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const several = Array.isArray(value);
  const searchable = options.length > manyOptions;
  const shown = options.filter(({ label }) =>
    label.toLowerCase().includes(search.trim().toLowerCase()),
  );
  return (
    <Sheet
      title={title}
      tall={searchable}
      onClose={onClose}
      footer={several && <Button label="Done" onPress={onClose} />}
    >
      {searchable && (
        <Field
          accessibilityLabel="Search"
          placeholder="Search…"
          value={search}
          onChangeText={setSearch}
          autoCorrect={false}
        />
      )}
      <View style={styles.options}>
        {shown.map((option) => (
          <OptionRow
            key={option.value}
            {...option}
            selected={
              several ? value.includes(option.value) : option.value === value
            }
            onPress={() => {
              onChoose(option.value);
              if (!several) onClose();
            }}
          />
        ))}
        {!shown.length && <Text tone="muted">No matches</Text>}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  cover: { flex: 1, justifyContent: "flex-end" },
  sheet: {
    flexShrink: 1,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  tall: { flexGrow: 1 },
  /** What it can be pulled down by. */
  grip: { paddingTop: 8 },
  handle: { alignSelf: "center", width: 36, height: 4, borderRadius: 2 },
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 40,
    marginTop: 12,
    marginBottom: 12,
    paddingHorizontal: 20,
  },
  body: { gap: 16, paddingHorizontal: 20 },
  footer: { gap: 12, paddingTop: 8, paddingHorizontal: 20 },
  actions: { flexDirection: "row", alignItems: "center", gap: 8 },
  options: { marginHorizontal: -20 },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 52,
    paddingVertical: 8,
    paddingHorizontal: 20,
  },
  swatch: { width: 14, height: 14, borderRadius: 7 },
  disabled: { opacity: 0.45 },
});
