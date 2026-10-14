import { Feather } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { AppText as Text } from '@/components/AppControls';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { usePitchColors } from '@/hooks/usePitchColors';

interface EventProgressProps {
  title: string;
  steps: readonly string[];
  activeIndex: number;
}

export function EventProgress({ title, steps, activeIndex }: EventProgressProps) {
  const colors = usePitchColors();
  if (steps.length === 0) return null;
  const currentIndex = Math.max(0, Math.min(activeIndex, steps.length - 1));

  return (
    <View
      style={styles.row}
      accessibilityLabel={`${title} step ${currentIndex + 1} of ${steps.length}: ${steps[currentIndex]}`}
    >
      {steps.map((label, index) => {
        const completed = index < currentIndex;
        const active = index === currentIndex;
        return (
          <View key={`${index}-${label}`} style={styles.item}>
            <View style={[
              styles.number,
              {
                backgroundColor: completed || active ? colors.primary : colors.card,
                borderColor: completed || active ? colors.primary : colors.border,
              },
            ]}>
              {completed ? (
                <Feather name="check" size={11} color={colors.primaryForeground} />
              ) : (
                <Text style={[styles.numberText, { color: active ? colors.primaryForeground : colors.mutedForeground }]}>
                  {index + 1}
                </Text>
              )}
            </View>
            <Text numberOfLines={1} style={[
              styles.label,
              { color: active ? colors.foreground : colors.mutedForeground },
            ]}>
              {label}
            </Text>
            {index < steps.length - 1 ? (
              <View style={[styles.connector, { backgroundColor: completed ? colors.primary : colors.border }]} />
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  item: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 4 },
  number: { width: 20, height: 20, flexShrink: 0, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  numberText: { fontSize: 10, fontWeight: TEXT_WEIGHT.bold },
  label: { flexShrink: 1, fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  connector: { flex: 1, minWidth: 6, height: StyleSheet.hairlineWidth, marginHorizontal: 2 },
});
