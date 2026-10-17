import { Feather } from '@expo/vector-icons';
import { StyleSheet } from 'react-native';
import { AppPressable as Pressable } from '@/components/AppControls';
import { useColors } from '@/hooks/useColors';
import { openNativeDateTimePicker, type NativePickerMode } from '@/components/DateTimePicker';

export function DateTimePickerButton({
  value,
  mode,
  label,
  onSelect,
  testID,
}: {
  value: Date;
  mode: NativePickerMode;
  label: string;
  onSelect: (value: Date) => void;
  testID: string;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => openNativeDateTimePicker({ value, mode, onSelect })}
      style={[styles.button, { backgroundColor: colors.secondary, borderColor: colors.border }]}
      testID={testID}
    >
      <Feather name={mode === 'date' ? 'calendar' : 'clock'} size={17} color={colors.foreground} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 42, height: 42, borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
