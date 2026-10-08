import React from 'react';
import { StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import { AppText as Text } from '@/components/AppControls';
import { ratingScale } from '@/constants/ratingScale';

const offsets = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

/** A real one-pixel black outline that also works in the future native app. */
export function OutlinedText({ children, style, numberOfLines = 1 }: {
  children: string;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}) {
  return (
    <View>
      <View
        pointerEvents="none"
        aria-hidden
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={StyleSheet.absoluteFill}
      >
        {offsets.map(([x, y]) => (
          <Text
            key={`${x}-${y}`}
            numberOfLines={numberOfLines}
            style={[style, StyleSheet.absoluteFill, {
              color: ratingScale.outline,
              transform: [{ translateX: x }, { translateY: y }],
            }]}
          >{children}</Text>
        ))}
      </View>
      <Text numberOfLines={numberOfLines} style={[style, { color: ratingScale.text }]}>
        {children}
      </Text>
    </View>
  );
}
