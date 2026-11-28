import { type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';

const COLLAPSED_WIDTH = 44;
const EXPANDED_RAIL_GAP = 8;
const MIN_EXPANDED_WIDTH = 228;
const MAX_EXPANDED_WIDTH = 328;
const EXPANSION_DURATION = 220;

export function ProgressiveControlPane({
  enabled = true,
  expanded,
  children,
  style,
  testID,
}: {
  enabled?: boolean;
  expanded: boolean;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { width: viewportWidth } = useWindowDimensions();
  const expandedWidth = Math.min(
    MAX_EXPANDED_WIDTH,
    Math.max(MIN_EXPANDED_WIDTH, (viewportWidth - 32) * 0.29 + EXPANDED_RAIL_GAP),
  );
  const animatedStyle = useAnimatedStyle(() => enabled
    ? { width: withTiming(expanded ? expandedWidth : COLLAPSED_WIDTH, { duration: EXPANSION_DURATION }) }
    : {}, [enabled, expanded, expandedWidth]);

  return (
    <Animated.View style={[style, animatedStyle]} testID={testID}>
      {children}
    </Animated.View>
  );
}
