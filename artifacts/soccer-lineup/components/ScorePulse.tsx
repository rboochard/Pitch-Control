import React, { useEffect, useRef, type ReactNode } from 'react';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { MOTION_DURATION, MOTION_EASING } from '@/components/motion';

export function ScorePulse({ value, children }: { value: number; children: ReactNode }) {
  const reduceMotion = useReducedMotion();
  const previousValue = useRef(value);
  const scale = useSharedValue(1);

  useEffect(() => {
    if (previousValue.current === value) return;
    previousValue.current = value;
    if (reduceMotion) return;
    scale.value = 1.07;
    scale.value = withTiming(1, {
      duration: MOTION_DURATION.valueChange,
      easing: MOTION_EASING.settle,
    });
  }, [reduceMotion, scale, value]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return <Animated.View style={animatedStyle}>{children}</Animated.View>;
}
