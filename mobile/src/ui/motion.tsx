// Motion, the native side of the PWA's m-press / m-fade / m-enter (web
// globals.css): 120 ms press scale, 180 ms toasts and dialogs, 260 ms screen
// content entry, all with the design system's ease. Everything is skipped
// while the phone's "Remove animations" / Reduce Motion setting is on.
import { type ReactNode, useEffect, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Pressable, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import { motion } from "./theme";

export const EASE = Easing.bezier(0.2, 0, 0, 1);

// One app-wide reading of the setting (asked once, then kept current by a
// single listener), so the first frame of later screens already knows it.
let reducedNow = false;
let watching = false;
const listeners = new Set<(v: boolean) => void>();
function setReducedNow(v: boolean) {
  reducedNow = v;
  listeners.forEach((l) => l(v));
}
function watchReducedMotion() {
  if (watching) return;
  watching = true;
  void AccessibilityInfo.isReduceMotionEnabled()
    .then(setReducedNow)
    .catch(() => undefined);
  AccessibilityInfo.addEventListener("reduceMotionChanged", setReducedNow);
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(reducedNow);
  useEffect(() => {
    watchReducedMotion();
    listeners.add(setReduced);
    return () => {
      listeners.delete(setReduced);
    };
  }, []);
  return reduced;
}

// Content that fades and rises 6 px into place (m-enter), or 12 px over
// 180 ms for toasts and dialogs (`rise`, `duration`).
export function FadeIn({
  children,
  style,
  rise = 6,
  duration = motion.slow,
  passThrough,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  rise?: number;
  duration?: number;
  // Let touches through to what is underneath (toasts).
  passThrough?: boolean;
}) {
  const reduced = useReducedMotion();
  const t = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    if (reduced) {
      t.setValue(1);
      return;
    }
    const a = Animated.timing(t, { toValue: 1, duration, easing: EASE, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [reduced, t, duration]);
  return (
    <Animated.View
      pointerEvents={passThrough ? "none" : "auto"}
      style={[
        style,
        {
          opacity: t,
          transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [rise, 0] }) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// A pressable that scales to 0.97 over 120 ms while held (m-press).
// `pressedStyle` is laid over `style` while the finger is down.
export function PressScale({
  style,
  pressedStyle,
  onPressIn,
  onPressOut,
  children,
  ...rest
}: Omit<PressableProps, "style" | "children"> & {
  style?: StyleProp<ViewStyle>;
  pressedStyle?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  const scale = useState(() => new Animated.Value(1))[0];
  const [pressed, setPressed] = useState(false);
  const to = (v: number) => {
    if (reduced) return scale.setValue(1);
    Animated.timing(scale, { toValue: v, duration: motion.fast, easing: EASE, useNativeDriver: true }).start();
  };
  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(e) => {
        setPressed(true);
        to(motion.pressScale);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        setPressed(false);
        to(1);
        onPressOut?.(e);
      }}
      style={[style, pressed && pressedStyle, { transform: [{ scale }] }]}
    >
      {children}
    </AnimatedPressable>
  );
}

// A placeholder block that pulses while a screen loads (animate-pulse).
export function Pulse({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const o = useState(() => new Animated.Value(1))[0];
  useEffect(() => {
    if (reduced) {
      o.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(o, { toValue: 0.5, duration: 800, easing: EASE, useNativeDriver: true }),
        Animated.timing(o, { toValue: 1, duration: 800, easing: EASE, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduced, o]);
  return <Animated.View style={[style, { opacity: o }]}>{children}</Animated.View>;
}
