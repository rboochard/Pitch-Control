import React from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { AppText as Text } from '@/components/AppControls';
import { useColors } from '@/hooks/useColors';

export function FootednessMarker({
  leftFoot,
  rightFoot,
}: {
  leftFoot: boolean;
  rightFoot: boolean;
}) {
  const colors = useColors();
  if (!leftFoot && !rightFoot) return null;

  const footLabel = leftFoot && rightFoot ? 'Both feet' : leftFoot ? 'Left foot' : 'Right foot';
  const renderCleat = (side: 'left' | 'right') => (
    <View key={side} style={styles.cleatFrame}>
      <MaterialCommunityIcons
        name="shoe-cleat"
        size={23}
        color={colors.primary}
        style={side === 'left' ? styles.leftShoe : undefined}
      />
      <View
        style={[
          styles.letterBadge,
          side === 'left' ? styles.leftHeel : styles.rightHeel,
          { backgroundColor: colors.background, borderColor: colors.primary },
        ]}
      >
        <Text style={[styles.letter, { color: colors.foreground }]}>{side === 'left' ? 'L' : 'R'}</Text>
      </View>
    </View>
  );

  return (
    <View style={styles.group} accessible accessibilityRole="image" accessibilityLabel={footLabel}>
      {/* Put both labels on the outside heels so neither sits between the shoes. */}
      {rightFoot ? (
        renderCleat('right')
      ) : null}
      {leftFoot ? (
        renderCleat('left')
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { flexDirection: 'row', alignItems: 'center', gap: 1 },
  cleatFrame: { width: 25, height: 25, alignItems: 'center', justifyContent: 'center' },
  letterBadge: {
    position: 'absolute',
    top: 0,
    width: 11,
    height: 11,
    borderWidth: 1,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  letter: { fontSize: 7, lineHeight: 8, fontWeight: '800' },
  rightHeel: { left: 0 },
  leftHeel: { right: 0 },
  leftShoe: { transform: [{ scaleX: -1 }] },
});
