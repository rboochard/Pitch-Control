import React, { forwardRef } from 'react';
import {
  Pressable as NativePressable,
  Text as NativeText,
  TextInput as NativeTextInput,
  StyleSheet,
  type PressableProps,
  type PressableStateCallbackType,
  type StyleProp,
  type TextProps,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { adjustButtonPadding, BUTTON_SPACING_OPTIONS, expandCompactHitSlop, UI_TEXT_SIZE_OPTIONS } from '@/constants/uiPreferences';
import { useSquadButtonSpacing, useSquadTextSize } from '@/store/SquadContext';

function getScaledTextStyle(style: StyleProp<TextStyle> | undefined, scale: number): TextStyle {
  const flattened = StyleSheet.flatten(style);
  const scaledStyle: TextStyle = flattened ? { ...flattened } : {};

  if (typeof scaledStyle.fontSize === 'number') {
    scaledStyle.fontSize = Math.max(8, Math.round(scaledStyle.fontSize * scale));
  }
  if (typeof scaledStyle.lineHeight === 'number') {
    scaledStyle.lineHeight = Math.max(10, Math.round(scaledStyle.lineHeight * scale));
  }
  if (typeof scaledStyle.letterSpacing === 'number') {
    scaledStyle.letterSpacing *= scale;
  }
  return scaledStyle;
}

export const AppText = forwardRef<React.ElementRef<typeof NativeText>, TextProps>(
  ({ style, ...props }, ref) => {
    const size = useSquadTextSize();
    const scale = UI_TEXT_SIZE_OPTIONS.find((option) => option.id === size)?.scale ?? 1;
    return <NativeText {...props} ref={ref} style={getScaledTextStyle(style, scale)} />;
  },
);
AppText.displayName = 'AppText';

export const AppTextInput = forwardRef<
  React.ElementRef<typeof NativeTextInput>,
  TextInputProps
>(({ style, ...props }, ref) => {
  const size = useSquadTextSize();
  const scale = UI_TEXT_SIZE_OPTIONS.find((option) => option.id === size)?.scale ?? 1;
  const spacing = useSquadButtonSpacing();
  const option = BUTTON_SPACING_OPTIONS.find((item) => item.id === spacing);
  const flattened = StyleSheet.flatten(style);
  const numeric = (...values: unknown[]) => {
    const value = values.find((candidate) => typeof candidate === 'number');
    return typeof value === 'number' ? value : 0;
  };
  const horizontal = option?.extraHorizontal ?? 0;
  const vertical = option?.extraVertical ?? 0;
  const inputStyle = option && (horizontal !== 0 || vertical !== 0) &&
    flattened?.position !== 'absolute' && !(typeof flattened?.height === 'number' && flattened.height >= 80)
    ? [
        style,
        adjustButtonPadding(
          {
            minHeight: typeof flattened?.minHeight === 'number' ? flattened.minHeight : undefined,
            minWidth: typeof flattened?.minWidth === 'number' ? flattened.minWidth : undefined,
            height: typeof flattened?.height === 'number' ? flattened.height : undefined,
            width: typeof flattened?.width === 'number' ? flattened.width : undefined,
            paddingTop: numeric(flattened?.paddingTop, flattened?.paddingVertical, flattened?.padding),
            paddingBottom: numeric(flattened?.paddingBottom, flattened?.paddingVertical, flattened?.padding),
            paddingLeft: numeric(flattened?.paddingLeft, flattened?.paddingHorizontal, flattened?.padding),
            paddingRight: numeric(flattened?.paddingRight, flattened?.paddingHorizontal, flattened?.padding),
          },
          vertical,
          horizontal,
        ),
      ]
    : style;
  return <NativeTextInput {...props} ref={ref} style={getScaledTextStyle(inputStyle, scale)} />;
});
AppTextInput.displayName = 'AppTextInput';

function hasTextChild(node: React.ReactNode): boolean {
  if (typeof node === 'string') return node.trim().length > 0;
  if (Array.isArray(node)) return node.some(hasTextChild);
  if (!React.isValidElement<{ children?: React.ReactNode }>(node)) return false;
  if (node.type === AppText) return true;
  return hasTextChild(node.props.children);
}

function getButtonSpacingStyle(
  style: PressableProps['style'],
  state: PressableStateCallbackType,
  vertical: number,
  horizontal: number,
): StyleProp<ViewStyle> {
  const original = typeof style === 'function' ? style(state) : style;
  if (vertical === 0 && horizontal === 0) return original;

  const flattened = StyleSheet.flatten(original);
  if (
    (typeof flattened?.height === 'number' && flattened.height >= 80) ||
    flattened?.position === 'absolute' ||
    (typeof flattened?.minHeight === 'number' && flattened.minHeight >= 80)
  ) {
    return original;
  }
  const numeric = (value: unknown) => typeof value === 'number' ? value : 0;
  const basePadding = numeric(flattened?.padding);

  return [
    original,
    adjustButtonPadding(
      {
        ...(typeof flattened?.minHeight === 'number' ? { minHeight: flattened.minHeight } : {}),
        ...(typeof flattened?.minWidth === 'number' ? { minWidth: flattened.minWidth } : {}),
        ...(typeof flattened?.height === 'number' ? { height: flattened.height } : {}),
        ...(typeof flattened?.width === 'number' ? { width: flattened.width } : {}),
        paddingTop: numeric(flattened?.paddingTop ?? flattened?.paddingVertical ?? basePadding),
        paddingBottom: numeric(flattened?.paddingBottom ?? flattened?.paddingVertical ?? basePadding),
        paddingLeft: numeric(flattened?.paddingLeft ?? flattened?.paddingHorizontal ?? basePadding),
        paddingRight: numeric(flattened?.paddingRight ?? flattened?.paddingHorizontal ?? basePadding),
      },
      vertical,
      horizontal,
    ),
  ];
}

export const AppPressable = forwardRef<React.ElementRef<typeof NativePressable>, PressableProps>(
  ({ children, style, ...props }, ref) => {
    const spacing = useSquadButtonSpacing();
    const option = BUTTON_SPACING_OPTIONS.find((item) => item.id === spacing);
    const canExpand = !!option && typeof children !== 'function' && hasTextChild(children);

    const adjustedStyle = canExpand
      ? (state: PressableStateCallbackType): StyleProp<ViewStyle> =>
          getButtonSpacingStyle(
            style,
            state,
            option.extraVertical,
            option.extraHorizontal,
          )
      : style;
    const compactHitSlop = expandCompactHitSlop(
      props.hitSlop,
      canExpand && option.extraVertical <= -6,
    );

    return (
      <NativePressable {...props} ref={ref} hitSlop={compactHitSlop} style={adjustedStyle}>
        {children}
      </NativePressable>
    );
  },
);
AppPressable.displayName = 'AppPressable';
