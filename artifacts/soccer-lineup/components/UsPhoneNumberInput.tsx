import { useRef, useState } from 'react';
import {
  Platform,
  StyleSheet,
  TextInput as NativeTextInput,
  View,
  type NativeSyntheticEvent,
  type StyleProp,
  type TextInputSelectionChangeEventData,
  type TextStyle,
} from 'react-native';
import { TEXT_SIZE } from '@/constants/typography';
import { getInterfaceScaleFactor, UI_TEXT_SIZE_OPTIONS } from '@/constants/uiPreferences';
import { useColors } from '@/hooks/useColors';
import { useSquadInterfaceScale, useSquadTextSize } from '@/store/SquadContext';

type Selection = { start: number; end: number };

interface UsPhoneNumberInputProps {
  value?: string;
  onChangeText: (digits: string) => void;
  testID: string;
  accessibilityLabel: string;
  shellStyle?: StyleProp<TextStyle>;
}

function phoneDigits(value: string): string {
  const digits = value.replace(/\D/g, '');
  const hasCountryPrefix =
    /^\s*\+?1(?:\s|\(|-)/.test(value) || (digits.length === 11 && digits.startsWith('1'));
  return (hasCountryPrefix && digits.startsWith('1') ? digits.slice(1) : digits).slice(0, 10);
}

function formatPhoneDigits(digits: string): string {
  if (!digits) return '';
  const area = digits.slice(0, 3);
  const exchange = digits.slice(3, 6);
  const lastFour = digits.slice(6, 10);
  if (digits.length < 3) return `1 (${area}`;
  if (digits.length === 3) return `1 (${area})`;
  if (digits.length < 7) return `1 (${area}) ${exchange}`;
  return `1 (${area}) ${exchange}-${lastFour}`;
}

function editableDigitsBefore(value: string, characterOffset: number): number {
  const prefix = value.slice(0, Math.max(0, characterOffset));
  const allDigitsBefore = prefix.replace(/\D/g, '').length;
  const hasCountryPrefix = /^\s*1\s*\(/.test(value);
  return Math.max(0, allDigitsBefore - (hasCountryPrefix && allDigitsBefore > 0 ? 1 : 0));
}

function formattedOffsetAfterDigits(value: string, digitCount: number): number {
  if (!value) return 0;
  const firstAreaDigit = value.indexOf('(') + 1;
  if (digitCount <= 0) return firstAreaDigit;
  let seen = 0;
  for (let index = firstAreaDigit; index < value.length; index += 1) {
    if (/\d/.test(value[index])) {
      seen += 1;
      if (seen >= digitCount) return index + 1;
    }
  }
  return value.length;
}

function changedDigitCursor(previous: string, next: string): number {
  let prefix = 0;
  while (prefix < previous.length && prefix < next.length && previous[prefix] === next[prefix]) {
    prefix += 1;
  }
  let suffix = 0;
  while (
    suffix < previous.length - prefix &&
    suffix < next.length - prefix &&
    previous[previous.length - 1 - suffix] === next[next.length - 1 - suffix]
  ) {
    suffix += 1;
  }
  const inserted = Math.max(0, next.length - prefix - suffix);
  return Math.min(10, prefix + inserted);
}

export function UsPhoneNumberInput({
  value = '',
  onChangeText,
  testID,
  accessibilityLabel,
  shellStyle,
}: UsPhoneNumberInputProps) {
  const colors = useColors();
  const interfaceScale = getInterfaceScaleFactor(useSquadInterfaceScale());
  const textSize = useSquadTextSize();
  const textScale = interfaceScale * (UI_TEXT_SIZE_OPTIONS.find((option) => option.id === textSize)?.scale ?? 1);
  const currentDigits = phoneDigits(value);
  const displayValue = formatPhoneDigits(currentDigits);
  const [selection, setSelection] = useState<Selection | undefined>();
  const [focused, setFocused] = useState(false);
  const selectionRef = useRef<Selection>({ start: 0, end: 0 });
  const lastKeyRef = useRef('');

  const handleChangeText = (nextText: string) => {
    const key = lastKeyRef.current;
    lastKeyRef.current = '';
    let nextDigits = phoneDigits(nextText);
    const beforeStart = editableDigitsBefore(displayValue, selectionRef.current.start);
    const beforeEnd = editableDigitsBefore(displayValue, selectionRef.current.end);
    const selectedDigits = Math.max(0, beforeEnd - beforeStart);

    // If Backspace/Delete only removed a formatting character, remove the
    // adjacent digit instead so the mask remains predictable.
    if (nextDigits === currentDigits && selectedDigits === 0 && key === 'Backspace' && beforeStart > 0) {
      nextDigits = `${currentDigits.slice(0, beforeStart - 1)}${currentDigits.slice(beforeStart)}`;
    } else if (
      nextDigits === currentDigits &&
      selectedDigits === 0 &&
      key === 'Delete' &&
      beforeStart < currentDigits.length
    ) {
      nextDigits = `${currentDigits.slice(0, beforeStart)}${currentDigits.slice(beforeStart + 1)}`;
    }

    let nextDigitCursor = changedDigitCursor(currentDigits, nextDigits);
    if (/^\d$/.test(key)) {
      nextDigitCursor = Math.min(10, beforeStart + 1);
    } else if (key === 'Backspace') {
      nextDigitCursor = selectedDigits > 0 ? beforeStart : Math.max(0, beforeStart - 1);
    } else if (key === 'Delete') {
      nextDigitCursor = beforeStart;
    }

    const nextDisplay = formatPhoneDigits(nextDigits);
    const offset = formattedOffsetAfterDigits(nextDisplay, nextDigitCursor);
    const nextSelection = { start: offset, end: offset };
    selectionRef.current = nextSelection;
    setSelection(nextSelection);
    onChangeText(nextDigits);
  };

  const handleSelectionChange = (event: NativeSyntheticEvent<TextInputSelectionChangeEventData>) => {
    const nextSelection = event.nativeEvent.selection;
    selectionRef.current = nextSelection;
    setSelection(nextSelection);
  };

  return (
    <View style={styles.container} testID={`${testID}-container`}>
      <NativeTextInput
        accessibilityLabel={accessibilityLabel}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="number-pad"
        onChangeText={handleChangeText}
        onKeyPress={({ nativeEvent }) => {
          lastKeyRef.current = nativeEvent.key;
        }}
        onSelectionChange={handleSelectionChange}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder="1 (###) ###-####"
        placeholderTextColor={colors.mutedForeground}
        selection={selection}
        selectTextOnFocus={false}
        style={[
          styles.input,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            borderRadius: 11 * interfaceScale,
            color: colors.foreground,
            fontSize: TEXT_SIZE.body * textScale,
            height: 42 * interfaceScale,
            minHeight: 42 * interfaceScale,
            paddingHorizontal: 10 * interfaceScale,
          },
          shellStyle,
          Platform.OS === 'web' ? styles.webInput : null,
          focused ? { borderColor: colors.primary } : null,
        ]}
        testID={testID}
        value={displayValue}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%' },
  input: {
    borderWidth: 1,
    width: '100%',
    maxWidth: '100%',
    minWidth: 0,
    boxSizing: 'border-box',
    textAlign: 'left',
    includeFontPadding: false,
  },
  webInput: {
    outlineStyle: 'none' as TextStyle['outlineStyle'],
    outlineWidth: 0,
    outlineColor: 'transparent',
  },
});
