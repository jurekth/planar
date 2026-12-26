import { useEffect, useState, type ComponentProps } from "react";
import { Animated } from "react-native";
import { useReducedMotion } from "../../lib/motion";

/** Fades what it holds to an opacity, from another one when it first appears. */
export function Fade({
  to = 1,
  from = to,
  delay = 0,
  duration = 350,
  style,
  ...props
}: ComponentProps<typeof Animated.View> & {
  to?: number;
  from?: number;
  delay?: number;
  duration?: number;
}) {
  const reduced = useReducedMotion();
  const [opacity] = useState(() => new Animated.Value(from));
  useEffect(() => {
    if (reduced) return opacity.setValue(to);
    const fading = Animated.timing(opacity, {
      toValue: to,
      delay,
      duration,
      useNativeDriver: true,
    });
    fading.start();
    return () => fading.stop();
  }, [reduced, opacity, to, delay, duration]);
  return <Animated.View {...props} style={[style, { opacity }]} />;
}
