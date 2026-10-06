import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
import { ratingScale } from '@/constants/ratingScale';

const offsets = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

/** A real one-pixel black outline that also works in the future native app. */
export function OutlinedText({ children, style }: {
  children: string;
  style?: StyleProp<TextStyle>;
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
            numberOfLines={1}
            style={[style, StyleSheet.absoluteFill, {
              color: ratingScale.outline,
              transform: [{ translateX: x }, { translateY: y }],
            }]}
          >{children}</Text>
        ))}
      </View>
      <Text numberOfLines={1} style={[style, { color: ratingScale.text }]}>
        {children}
      </Text>
    </View>
  );
}
