import React, { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { MOTION_DURATION, MOTION_EASING } from '@/components/motion';

export function DisclosureContent({
  expanded,
  children,
  contentStyle,
  testID,
}: {
  expanded: boolean;
  children: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const reduceMotion = useReducedMotion();
  const [mounted, setMounted] = useState(expanded);
  const [hasMeasured, setHasMeasured] = useState(false);
  const firstLayout = useRef(true);
  const shouldAnimateOpen = useRef(false);
  const contentHeight = useSharedValue(0);
  const progress = useSharedValue(expanded ? 1 : 0);
  const duration = reduceMotion ? 0 : MOTION_DURATION.disclosure;

  const finishClose = useCallback(() => setMounted(false), []);
  const animateOpen = useCallback(() => {
    shouldAnimateOpen.current = false;
    progress.value = withTiming(1, { duration, easing: MOTION_EASING.enter });
  }, [duration, progress]);

  useLayoutEffect(() => {
    if (firstLayout.current) {
      firstLayout.current = false;
      return;
    }

    if (expanded) {
      setMounted(true);
      if (contentHeight.value > 0) {
        animateOpen();
      } else {
        shouldAnimateOpen.current = true;
      }
      return;
    }

    shouldAnimateOpen.current = false;
    if (!mounted) {
      progress.value = 0;
      return;
    }
    progress.value = withTiming(0, { duration, easing: MOTION_EASING.settle }, (finished) => {
      if (finished) runOnJS(finishClose)();
    });
  }, [animateOpen, contentHeight, duration, expanded, finishClose, mounted, progress]);

  const onContentLayout = (event: LayoutChangeEvent) => {
    const nextHeight = event.nativeEvent.layout.height;
    contentHeight.value = nextHeight;
    if (!hasMeasured) setHasMeasured(true);
    if (expanded && shouldAnimateOpen.current && nextHeight > 0) animateOpen();
  };

  const animatedStyle = useAnimatedStyle(() => ({
    height: hasMeasured ? contentHeight.value * progress.value : undefined,
    opacity: progress.value,
    transform: [{ translateY: -4 * (1 - progress.value) }],
  }), [hasMeasured]);

  if (!mounted) return null;

  return (
    <Animated.View
      accessibilityElementsHidden={!expanded}
      importantForAccessibility={expanded ? 'auto' : 'no-hide-descendants'}
      pointerEvents={expanded ? 'auto' : 'none'}
      style={[styles.clip, animatedStyle]}
      testID={testID}
    >
      <View onLayout={onContentLayout} style={contentStyle}>
        {children}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
});
