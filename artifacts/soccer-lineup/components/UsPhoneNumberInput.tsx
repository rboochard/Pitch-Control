import { useEffect, useRef, useState } from 'react';
import { StyleSheet, TextInput as NativeTextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import { AppText as Text } from '@/components/AppControls';
import { TEXT_SIZE } from '@/constants/typography';
import { getInterfaceScaleFactor, UI_TEXT_SIZE_OPTIONS } from '@/constants/uiPreferences';
import { useColors } from '@/hooks/useColors';
import { useSquadInterfaceScale, useSquadTextSize } from '@/store/SquadContext';

type PhoneSegments = { area: string; exchange: string; lastFour: string };
type PhonePart = keyof PhoneSegments;

interface UsPhoneNumberInputProps {
  value?: string;
  onChangeText: (digits: string) => void;
  testID: string;
  accessibilityLabel: string;
  shellStyle?: StyleProp<ViewStyle>;
}

function phoneSegmentsFromValue(value: string): PhoneSegments {
  let digits = value.replace(/\D/g, '');
  const hasCountryPrefix =
    /^\s*\+?1(?:\s|\(|-)/.test(value) || (digits.length === 11 && digits.startsWith('1'));
  if (hasCountryPrefix && digits.startsWith('1')) digits = digits.slice(1);
  return {
    area: digits.slice(0, 3),
    exchange: digits.slice(3, 6),
    lastFour: digits.slice(6, 10),
  };
}

function joinPhoneSegments(segments: PhoneSegments): string {
  return `${segments.area}${segments.exchange}${segments.lastFour}`;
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
  const [segments, setSegments] = useState(() => phoneSegmentsFromValue(value));
  const pendingEchoRef = useRef<string | null>(null);
  const areaRef = useRef<NativeTextInput | null>(null);
  const exchangeRef = useRef<NativeTextInput | null>(null);
  const lastFourRef = useRef<NativeTextInput | null>(null);

  useEffect(() => {
    if (pendingEchoRef.current === value) {
      pendingEchoRef.current = null;
      return;
    }
    setSegments(phoneSegmentsFromValue(value));
  }, [value]);

  const updatePart = (part: PhonePart, text: string) => {
    const maxLength = part === 'lastFour' ? 4 : 3;
    const next = { ...segments, [part]: text.replace(/\D/g, '').slice(0, maxLength) };
    const digits = joinPhoneSegments(next);
    setSegments(next);
    pendingEchoRef.current = digits === value ? null : digits;
    onChangeText(digits);
    if (part === 'area' && next.area.length === 3) exchangeRef.current?.focus();
    if (part === 'exchange' && next.exchange.length === 3) lastFourRef.current?.focus();
  };

  const handleBackspace = (part: PhonePart, partValue: string, key: string) => {
    if (key !== 'Backspace' || partValue) return;
    if (part === 'lastFour') exchangeRef.current?.focus();
    if (part === 'exchange') areaRef.current?.focus();
  };

  const digitInputStyle = (width: number) => [
    styles.digitsInput,
    {
      color: colors.foreground,
      width: width * textScale,
      minHeight: 34 * interfaceScale,
      height: 34 * interfaceScale,
      fontSize: TEXT_SIZE.body * textScale,
    },
  ];

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.shell,
        { backgroundColor: colors.card, borderColor: colors.border },
        shellStyle,
      ]}
      testID={testID}
    >
      <Text style={[styles.literal, { color: colors.foreground }]}>1 (</Text>
      <NativeTextInput
        ref={areaRef}
        value={segments.area}
        onChangeText={(text) => updatePart('area', text)}
        onKeyPress={({ nativeEvent }) => handleBackspace('area', segments.area, nativeEvent.key)}
        keyboardType="number-pad"
        placeholder="###"
        placeholderTextColor={colors.mutedForeground}
        maxLength={3}
        accessibilityLabel={`${accessibilityLabel}, area code`}
        style={digitInputStyle(29)}
        testID={`${testID}-area`}
      />
      <Text style={[styles.literal, { color: colors.foreground }]}>{') '}</Text>
      <NativeTextInput
        ref={exchangeRef}
        value={segments.exchange}
        onChangeText={(text) => updatePart('exchange', text)}
        onKeyPress={({ nativeEvent }) => handleBackspace('exchange', segments.exchange, nativeEvent.key)}
        keyboardType="number-pad"
        placeholder="###"
        placeholderTextColor={colors.mutedForeground}
        maxLength={3}
        accessibilityLabel={`${accessibilityLabel}, next three digits`}
        style={digitInputStyle(29)}
        testID={`${testID}-exchange`}
      />
      <Text style={[styles.literal, { color: colors.foreground }]}>-</Text>
      <NativeTextInput
        ref={lastFourRef}
        value={segments.lastFour}
        onChangeText={(text) => updatePart('lastFour', text)}
        onKeyPress={({ nativeEvent }) => handleBackspace('lastFour', segments.lastFour, nativeEvent.key)}
        keyboardType="number-pad"
        placeholder="####"
        placeholderTextColor={colors.mutedForeground}
        maxLength={4}
        accessibilityLabel={`${accessibilityLabel}, last four digits`}
        style={digitInputStyle(37)}
        testID={`${testID}-last-four`}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    minHeight: 42,
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 9,
    flexDirection: 'row',
    alignItems: 'center',
  },
  literal: { fontSize: TEXT_SIZE.body },
  digitsInput: {
    paddingHorizontal: 0,
    paddingVertical: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    textAlign: 'left',
    includeFontPadding: false,
  },
});
