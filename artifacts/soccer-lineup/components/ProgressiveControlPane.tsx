import { useEffect, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

const COLLAPSED_WIDTH = 44;
const MIN_EXPANDED_WIDTH = 220;
const MAX_EXPANDED_WIDTH = 320;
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
  const width = useSharedValue(COLLAPSED_WIDTH);
  const expandedWidth = Math.min(MAX_EXPANDED_WIDTH, Math.max(MIN_EXPANDED_WIDTH, (viewportWidth - 32) * 0.29));
  const animatedStyle = useAnimatedStyle(() => enabled
    ? { width: width.value, flex: 0 }
    : {});

  useEffect(() => {
    if (!enabled) return;
    width.value = withTiming(expanded ? expandedWidth : COLLAPSED_WIDTH, {
      duration: EXPANSION_DURATION,
    });
  }, [enabled, expanded, expandedWidth, width]);

  return (
    <Animated.View style={[style, animatedStyle]} testID={testID}>
      {children}
    </Animated.View>
  );
}
