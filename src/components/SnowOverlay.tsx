import React, { useEffect, useMemo, useState } from 'react';
import { AppState, AppStateStatus, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSnow } from '../contexts/SnowContext';

const FLAKE_COUNT = 20;

interface FlakeConfig {
  left: number; // percent of screen width
  size: number;
  duration: number;
  delay: number;
  opacity: number;
}

function Flake({ config, height }: { config: FlakeConfig; height: number }) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(
      config.delay,
      withRepeat(withTiming(1, { duration: config.duration, easing: Easing.linear }), -1, false)
    );
  }, [config.delay, config.duration, progress]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: progress.value * (height + 40) - 20 }],
  }));

  return (
    <Animated.View
      style={[
        styles.flake,
        style,
        {
          left: `${config.left}%`,
          width: config.size,
          height: config.size,
          opacity: config.opacity,
        },
      ]}
    />
  );
}

/** A subtle, non-interactive snowfall overlay. `enabled` is the caller's
 * date-window/route check; this also folds in the user's own "turn off
 * snow" preference, the OS "reduce motion" setting, and app-background state. */
export default function SnowOverlay({ enabled }: { enabled: boolean }) {
  const { height } = useWindowDimensions();
  const { snowEnabled } = useSnow();
  const reducedMotion = useReducedMotion();
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');

  useEffect(() => {
    const onChange = (next: AppStateStatus) => setAppActive(next === 'active');
    const sub = AppState.addEventListener('change', onChange);
    return () => sub.remove();
  }, []);

  const flakes = useMemo<FlakeConfig[]>(
    () =>
      Array.from({ length: FLAKE_COUNT }, () => ({
        left: Math.random() * 100,
        size: 4 + Math.random() * 5,
        duration: 9000 + Math.random() * 7000,
        delay: Math.random() * 9000,
        opacity: 0.4 + Math.random() * 0.5,
      })),
    []
  );

  if (!enabled || !snowEnabled || reducedMotion || !appActive) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {flakes.map((config, i) => (
        <Flake key={i} config={config} height={height} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flake: {
    position: 'absolute',
    top: 0,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
  },
});
