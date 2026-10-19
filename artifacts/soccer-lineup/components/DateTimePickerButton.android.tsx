import { useState } from 'react';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Feather } from '@expo/vector-icons';
import { StyleSheet } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { useColors } from '@/hooks/useColors';
import type { NativePickerMode } from '@/components/DateTimePicker';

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

  const handleChange = (event: DateTimePickerEvent, selected?: Date) => {
    setVisible(false);
    if (event.type === 'set' && selected) onSelect(selected);
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => setVisible(true)}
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
      {visible ? (
        <DateTimePicker
          value={value}
          mode={mode}
          display={mode === 'date' ? 'calendar' : 'clock'}
          is24Hour={false}
          onChange={handleChange}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  button: { width: 42, height: 42, borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  valueButton: { width: '100%', minHeight: 44, height: 44, flexDirection: 'row', gap: 7, paddingHorizontal: 9 },
  valueText: { flexShrink: 1, fontSize: 14, fontWeight: '600' },
});
