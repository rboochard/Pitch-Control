import { useState } from 'react';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Feather } from '@expo/vector-icons';
import { Modal, StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { useColors } from '@/hooks/useColors';
import type { NativePickerMode } from '@/components/DateTimePicker';
import { TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { MODAL_SCRIM_COLOR } from '@/constants/colors';

export function DateTimePickerButton({
  value,
  mode,
  label,
  onSelect,
  testID,
  displayValue,
}: {
  value: Date;
  mode: NativePickerMode;
  label: string;
  onSelect: (value: Date) => void;
  testID: string;
  displayValue?: string;
}) {
  const colors = useColors();
  const [visible, setVisible] = useState(false);
  const [draft, setDraft] = useState(value);

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => {
          setDraft(value);
          setVisible(true);
        }}
        style={[
          styles.button,
          displayValue ? styles.valueButton : null,
          { backgroundColor: colors.secondary, borderColor: colors.border },
        ]}
        testID={testID}
      >
        <Feather name={mode === 'date' ? 'calendar' : 'clock'} size={17} color={colors.foreground} />
        {displayValue ? (
          <Text numberOfLines={1} style={[styles.valueText, { color: colors.foreground }]}>{displayValue}</Text>
        ) : null}
      </Pressable>
      <Modal transparent animationType="fade" visible={visible} onRequestClose={() => setVisible(false)}>
        <View style={styles.overlay}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close date and time picker"
            onPress={() => setVisible(false)} style={StyleSheet.absoluteFill} />
          <View style={[styles.sheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.sheetHeader}>
              <Pressable accessibilityRole="button" onPress={() => setVisible(false)} style={styles.action}>
                <Text style={[styles.actionText, { color: colors.mutedForeground }]}>Cancel</Text>
              </Pressable>
              <Text style={[styles.title, { color: colors.foreground }]}>{titleCaseHeader(label)}</Text>
              <Pressable accessibilityRole="button" onPress={() => {
                onSelect(draft);
                setVisible(false);
              }} style={styles.action}>
                <Text style={[styles.actionText, { color: colors.primary }]}>Done</Text>
              </Pressable>
            </View>
            <DateTimePicker
              value={draft}
              mode={mode}
              display="spinner"
              onValueChange={(_, selected) => {
                if (selected) setDraft(selected);
              }}
            />
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  button: { width: 42, height: 42, borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  valueButton: { width: '100%', minHeight: 44, height: 44, flexDirection: 'row', gap: 7, paddingHorizontal: 9 },
  valueText: { flexShrink: 1, fontSize: 14, fontWeight: '600' },
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
    backgroundColor: MODAL_SCRIM_COLOR,
  },
  sheet: {
    width: '100%',
    maxWidth: 420,
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
  },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  action: { minWidth: 56, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  actionText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
  title: { flex: 1, textAlign: 'center', fontSize: TEXT_SIZE.subsection, fontWeight: TEXT_WEIGHT.bold },
});
