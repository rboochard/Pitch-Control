import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText as Text } from '@/components/AppControls';
import { useColors } from '@/hooks/useColors';
import { POSITION_OPTIONS, type PositionCode } from '@/data/squad';

export function PlayerBadges({
  leftFoot,
  rightFoot,
  primaryPosition = null,
  positionGroup = null,
}: {
  leftFoot: boolean;
  rightFoot: boolean;
  primaryPosition?: PositionCode | null;
  positionGroup?: string | null;
}) {
  const colors = useColors();
  const footLabel = leftFoot && rightFoot ? 'Both feet' : leftFoot ? 'Left foot' : rightFoot ? 'Right foot' : '';
  const labels = Array.from(new Set([footLabel || null, primaryPosition, positionGroup]
    .filter((label): label is string => label !== null)));
  if (!labels.length) return null;
  const positionLabel = POSITION_OPTIONS.find(({ code }) => code === primaryPosition)?.label;
  return (
    <View style={styles.group} accessible accessibilityLabel={[
      footLabel, positionLabel ? `Primary position ${primaryPosition}, ${positionLabel}` : '',
      positionGroup ? `Position group ${positionGroup}` : '',
    ].filter(Boolean).join('. ')}>
      {labels.map((label) => (
        <View key={label} style={[styles.badge, { backgroundColor: colors.secondary }]}>
          <Text style={[label === footLabel ? styles.foot : styles.position, {
            color: label === footLabel ? colors.mutedForeground : colors.foreground,
          }]}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  badge: { minWidth: 20, paddingHorizontal: 4, paddingVertical: 2, borderRadius: 5, alignItems: 'center' },
  foot: { fontSize: 10, fontWeight: '600' },
  position: { fontSize: 11, fontWeight: '800' },
});
