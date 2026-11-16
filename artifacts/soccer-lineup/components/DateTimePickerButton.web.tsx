import { Feather } from '@expo/vector-icons';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { useColors } from '@/hooks/useColors';
import type { NativePickerMode } from '@/components/DateTimePicker';

function twoDigits(value: number): string {
  return String(value).padStart(2, '0');
}

function inputValue(value: Date, mode: NativePickerMode): string {
  if (mode === 'date') {
    return `${value.getFullYear()}-${twoDigits(value.getMonth() + 1)}-${twoDigits(value.getDate())}`;
  }
  return `${twoDigits(value.getHours())}:${twoDigits(value.getMinutes())}`;
}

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
  return (
    <span style={{ position: 'relative', display: 'flex', width: displayValue ? '100%' : 42, height: 42 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        style={[
          styles.button,
          displayValue ? styles.valueButton : null,
          { backgroundColor: colors.secondary, borderColor: colors.border },
        ]}
      >
        <Feather name={mode === 'date' ? 'calendar' : 'clock'} size={17} color={colors.foreground} />
        {displayValue ? (
          <Text numberOfLines={1} style={[styles.valueText, { color: colors.foreground }]}>{displayValue}</Text>
        ) : null}
      </Pressable>
      <input
        aria-label={label}
        data-testid={testID}
        type={mode}
        value={inputValue(value, mode)}
        step="60"
        onChange={(event) => {
          const next = event.currentTarget.value;
          if (!next) return;
          if (mode === 'date') {
            const selected = new Date(`${next}T12:00:00`);
            if (!Number.isNaN(selected.getTime())) onSelect(selected);
            return;
          }
          const [hours, minutes] = next.split(':').map(Number);
          const selected = new Date(value);
          selected.setHours(hours, minutes, 0, 0);
          onSelect(selected);
        }}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          opacity: 0.02,
          zIndex: 2,
          cursor: 'pointer',
          boxSizing: 'border-box',
          outline: 'none',
          border: 0,
          padding: 0,
          margin: 0,
        }}
      />
    </span>
  );
}

const styles = {
  button: {
    width: 42,
    height: 42,
    borderWidth: 1,
    borderStyle: 'solid' as const,
    borderRadius: 10,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  valueButton: {
    width: '100%' as const,
    minHeight: 44,
    height: 44,
    flexDirection: 'row' as const,
    gap: 7,
    paddingHorizontal: 9,
  },
  valueText: { flexShrink: 1, fontSize: 14, fontWeight: '600' as const },
};
