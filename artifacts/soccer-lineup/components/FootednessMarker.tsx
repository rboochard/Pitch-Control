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

  return (
    <View style={styles.group} accessible accessibilityRole="image" accessibilityLabel={footLabel}>
      {leftFoot ? (
        <View style={styles.glyph}>
          <MaterialCommunityIcons
            name="shoe-cleat"
            size={18}
            color={colors.primary}
            style={styles.leftShoe}
          />
          <Text style={[styles.letter, { color: colors.foreground }]}>L</Text>
        </View>
      ) : null}
      {rightFoot ? (
        <View style={styles.glyph}>
          <Text style={[styles.letter, { color: colors.foreground }]}>R</Text>
          <MaterialCommunityIcons name="shoe-cleat" size={18} color={colors.primary} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  glyph: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  letter: { fontSize: 8, lineHeight: 10, fontWeight: '800' },
  leftShoe: { transform: [{ scaleX: -1 }] },
});
