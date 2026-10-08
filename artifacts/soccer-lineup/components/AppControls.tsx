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
import { BUTTON_SPACING_OPTIONS, UI_TEXT_SIZE_OPTIONS } from '@/constants/uiPreferences';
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
  return <NativeTextInput {...props} ref={ref} style={getScaledTextStyle(style, scale)} />;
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
    flattened?.height !== undefined ||
    flattened?.position === 'absolute' ||
    (typeof flattened?.minHeight === 'number' && flattened.minHeight >= 80)
  ) {
    return original;
  }

  const base = flattened ?? {};
  const numeric = (value: unknown) => typeof value === 'number' ? value : 0;
  const basePadding = numeric(base.padding);
  const baseVertical = numeric(base.paddingVertical ?? basePadding);
  const baseHorizontal = numeric(base.paddingHorizontal ?? basePadding);
  const fixedWidth = base.width !== undefined;

  return [
    original,
    {
      ...(typeof base.minHeight === 'number'
        ? { minHeight: base.minHeight + vertical * 2 }
        : {}),
      paddingTop: numeric(base.paddingTop ?? baseVertical) + vertical,
      paddingBottom: numeric(base.paddingBottom ?? baseVertical) + vertical,
      ...(fixedWidth
        ? {}
        : {
            paddingLeft: numeric(base.paddingLeft ?? baseHorizontal) + horizontal,
            paddingRight: numeric(base.paddingRight ?? baseHorizontal) + horizontal,
          }),
    },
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

    return (
      <NativePressable {...props} ref={ref} style={adjustedStyle}>
        {children}
      </NativePressable>
    );
  },
);
AppPressable.displayName = 'AppPressable';
