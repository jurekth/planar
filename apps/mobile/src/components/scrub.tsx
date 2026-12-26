import { useRef, useState, type ReactNode } from "react";
import {
  PanResponder,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";

/** Where a finger is, as fractions of the width and height. */
type Spot = { x: number; y: number };

/**
 * An area read by tapping it or drawing a finger across it. What it draws can't be
 * touched itself.
 */
export function Scrub({
  onScrub,
  onEnd,
  every = false,
  disabled = false,
  style,
  children,
  label,
  reading,
  onStep,
}: {
  label: string;
  /** The current value, read aloud. */
  reading: string;
  /** Moves to the next or previous value, for assistive technology. */
  onStep: (by: 1 | -1) => void;
  onScrub: (spot: Spot, dragged: boolean) => void;
  onEnd?: () => void;
  /** Follows a finger in every direction. Otherwise up and down scrolls the page. */
  every?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const size = useRef({ width: 1, height: 1 });
  const from = useRef({ x: 0, y: 0 });
  const act = useRef({ onScrub, onEnd, every, disabled });
  act.current = { onScrub, onEnd, every, disabled };
  const at = (x: number, y: number, dragged: boolean) => {
    const part = (value: number, of: number) =>
      Math.min(1, Math.max(0, value / of));
    act.current.onScrub(
      { x: part(x, size.current.width), y: part(y, size.current.height) },
      dragged,
    );
  };
  const [responder] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, { dx, dy }) =>
        !act.current.disabled &&
        (act.current.every
          ? Math.hypot(dx, dy) > 4
          : Math.abs(dx) > 4 && Math.abs(dx) > Math.abs(dy)),
      onPanResponderGrant: ({ nativeEvent }) => {
        from.current = { x: nativeEvent.locationX, y: nativeEvent.locationY };
        at(from.current.x, from.current.y, true);
      },
      onPanResponderMove: (_, { dx, dy }) =>
        at(from.current.x + dx, from.current.y + dy, true),
      onPanResponderRelease: () => act.current.onEnd?.(),
      onPanResponderTerminate: () => act.current.onEnd?.(),
      onPanResponderTerminationRequest: () => false,
    }),
  );
  return (
    <View
      {...responder.panHandlers}
      style={style}
      onLayout={({ nativeEvent }) => {
        size.current = nativeEvent.layout;
      }}
    >
      <Pressable
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: reading }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={({ nativeEvent }) =>
          onStep(nativeEvent.actionName === "increment" ? 1 : -1)
        }
        disabled={disabled}
        style={StyleSheet.absoluteFill}
        onPress={({ nativeEvent }) => {
          at(nativeEvent.locationX, nativeEvent.locationY, false);
          onEnd?.();
        }}
      />
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {children}
      </View>
    </View>
  );
}
