import { Feather } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { usePitchColors } from '@/hooks/usePitchColors';

export interface EventSelectionSummaryRow {
  id: string;
  label: string;
  value: string;
  complete: boolean;
  optional?: boolean;
  disabled?: boolean;
  onChange?: () => void;
  testID?: string;
}

interface EventSelectionSummaryProps {
  rows: EventSelectionSummaryRow[];
}

export function EventSelectionSummary({ rows }: EventSelectionSummaryProps) {
  const colors = usePitchColors();
  if (rows.length === 0) return null;

  return (
    <View style={[styles.card, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
      {rows.map((row, index) => (
        <View key={row.id}>
          {index > 0 ? <View style={[styles.divider, { backgroundColor: colors.border }]} /> : null}
          <View style={[styles.row, row.disabled ? styles.disabled : null]}>
            <View style={[
              styles.index,
              {
                backgroundColor: row.complete ? colors.primary : colors.card,
                borderColor: row.complete ? colors.primary : colors.border,
              },
            ]}>
              {row.complete ? (
                <Feather name="check" size={12} color={colors.primaryForeground} />
              ) : (
                <Text style={[styles.indexText, { color: colors.mutedForeground }]}>{index + 1}</Text>
              )}
            </View>
            <View style={styles.copy}>
              <Text style={[styles.label, { color: colors.mutedForeground }]}>
                {row.label}{row.optional ? ' · OPTIONAL' : ''}
              </Text>
              <Text numberOfLines={1} style={[styles.value, { color: colors.foreground }]}>
                {row.value}
              </Text>
            </View>
            {row.onChange && !row.disabled ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${row.complete ? 'Change' : 'Select'} ${row.label.toLowerCase()}`}
                onPress={row.onChange}
                style={styles.changeButton}
                testID={row.testID}
              >
                <Text style={[styles.changeText, { color: colors.primary }]}>
                  {row.complete ? 'Change' : 'Select'}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 8, marginBottom: 8 },
  row: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 },
  disabled: { opacity: 0.5 },
  index: { width: 23, height: 23, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  indexText: { fontSize: 11, fontWeight: TEXT_WEIGHT.bold },
  copy: { flex: 1, minWidth: 0, gap: 1 },
  label: { fontSize: 9, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 0.5 },
  value: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  changeButton: { minHeight: 36, minWidth: 48, alignItems: 'flex-end', justifyContent: 'center', paddingHorizontal: 4 },
  changeText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: 31 },
});
