import { useState, type ComponentProps } from "react";
import {
  Animated,
  Pressable,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useReducedMotion } from "../lib/motion";

const Surface = Animated.createAnimatedComponent(Pressable);

/** Something with a surface of its own that gives way under the finger. */
export function Press({
  depth = 0.97,
  style,
  ...props
}: Omit<ComponentProps<typeof Pressable>, "style"> & {
  /** The size it is pressed to. Smaller things go further. */
  depth?: number;
  style: (pressed: boolean) => StyleProp<ViewStyle>;
}) {
  const reduced = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));
  const [pressed, setPressed] = useState(false);
  function press(down: boolean) {
    setPressed(down);
    if (reduced) return;
    Animated.spring(scale, {
      toValue: down ? depth : 1,
      stiffness: 500,
      damping: down ? 40 : 22,
      mass: 0.7,
      useNativeDriver: true,
    }).start();
  }
  return (
    <Surface
      {...props}
      onPressIn={() => press(true)}
      onPressOut={() => press(false)}
      style={[style(pressed), { transform: [{ scale }] }]}
    />
  );
}
