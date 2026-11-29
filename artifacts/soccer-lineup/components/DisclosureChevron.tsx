import { useEffect } from 'react';
import { Feather } from '@expo/vector-icons';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { MOTION_DURATION, MOTION_EASING } from '@/components/motion';

export function DisclosureChevron({ expanded, size, color }: {
  expanded: boolean;
  size: number;
  color: string;
}) {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(expanded ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(expanded ? 1 : 0, {
      duration: reduceMotion ? 0 : MOTION_DURATION.disclosure,
      easing: MOTION_EASING.settle,
    });
  }, [expanded, progress, reduceMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${180 * progress.value}deg` }],
  }));

  return (
    <Animated.View style={animatedStyle}>
      <Feather name="chevron-down" size={size} color={color} />
    </Animated.View>
  );
}
