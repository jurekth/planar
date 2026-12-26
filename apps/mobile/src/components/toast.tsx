import { BellIcon, CheckIcon, CloseIcon } from "@newfront/ui/components/icons";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { useReducedMotion } from "../lib/motion";
import { useTheme } from "../lib/theme";
import { Button, IconButton } from "./controls";
import { Icon } from "./icon";
import { Text } from "./text";

type Toast = {
  id: number;
  message: string;
  timeout: number;
  reminder?: boolean;
  undo?: () => void;
};
let toasts: Toast[] = [];
let lastId = 0;
const listeners = new Set<() => void>();
function update(next: Toast[]) {
  toasts = next.slice(-3);
  listeners.forEach((listener) => listener());
}
const add = (toast: Omit<Toast, "id">) =>
  update([...toasts, { ...toast, id: ++lastId }]);
const close = (id: number) => update(toasts.filter((t) => t.id !== id));

export const toast = (message: string) => add({ message, timeout: 4000 });
/** Announces something that needs attention soon, so it stays longer. */
export const remind = (message: string) =>
  add({ message, timeout: 15_000, reminder: true });
/** Offers to take back the latest change, in place of the one before it. */
export function undoable(message: string, undo: () => void) {
  update(toasts.filter((t) => !t.undo));
  add({ message, timeout: 8000, undo });
}

/** Where messages appear, above whatever is at the bottom of the screen. */
export function ToastRegion() {
  const shown = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => toasts,
  );
  return (
    <View pointerEvents="box-none" style={styles.region}>
      {shown.map((toast) => (
        <Message key={toast.id} {...toast} />
      ))}
    </View>
  );
}
function Message({ id, message, timeout, reminder, undo }: Toast) {
  const theme = useTheme();
  useEffect(() => {
    const timer = setTimeout(() => close(id), timeout);
    return () => clearTimeout(timer);
  }, [id, timeout]);
  const reduced = useReducedMotion();
  const [shown] = useState(() => new Animated.Value(reduced ? 1 : 0));
  useEffect(() => {
    Animated.spring(shown, {
      toValue: 1,
      stiffness: 320,
      damping: 28,
      useNativeDriver: true,
    }).start();
  }, [shown]);
  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      style={[
        styles.toast,
        {
          backgroundColor: theme.popover,
          borderColor: theme.border,
          opacity: shown,
          transform: [
            {
              translateY: shown.interpolate({
                inputRange: [0, 1],
                outputRange: [24, 0],
              }),
            },
          ],
        },
      ]}
    >
      <Icon
        of={reminder ? BellIcon : CheckIcon}
        size={18}
        color={theme.foreground}
      />
      <Text style={styles.message}>{message}</Text>
      {undo && (
        <Button
          size="small"
          variant="secondary"
          label="Undo"
          onPress={() => {
            close(id);
            undo();
          }}
        />
      )}
      <IconButton
        label="Dismiss"
        icon={CloseIcon}
        size={16}
        onPress={() => close(id)}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  region: {
    position: "absolute",
    left: 12,
    right: 12,
    bottom: 12,
    gap: 8,
  },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 52,
    paddingLeft: 16,
    paddingRight: 6,
    paddingVertical: 6,
    borderWidth: 1,
    borderRadius: 18,
    elevation: 6,
  },
  message: { flex: 1 },
});
