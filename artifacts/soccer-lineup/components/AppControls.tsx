import React, { forwardRef } from 'react';
import {
  Pressable as NativePressable,
  Text as NativeText,
  StyleSheet,
  type PressableProps,
  type PressableStateCallbackType,
  type TextProps,
  type TextStyle,
} from 'react-native';
import { BUTTON_SPACING_OPTIONS, UI_TEXT_SIZE_OPTIONS } from '@/constants/uiPreferences';
import { useSquadButtonSpacing, useSquadTextSize } from '@/store/SquadContext';

export const AppText = forwardRef<React.ElementRef<typeof NativeText>, TextProps>(
  ({ style, ...props }, ref) => {
    const size = useSquadTextSize();
    const scale = UI_TEXT_SIZE_OPTIONS.find((option) => option.id === size)?.scale ?? 1;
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

    return <NativeText {...props} ref={ref} style={scaledStyle} />;
  },
);
AppText.displayName = 'AppText';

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
): PressableProps['style'] {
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
  const basePadding = base.padding ?? 0;
  const baseVertical = base.paddingVertical ?? basePadding;
  const baseHorizontal = base.paddingHorizontal ?? basePadding;
  const fixedWidth = base.width !== undefined;

  return [
    original,
    {
      ...(typeof base.minHeight === 'number'
        ? { minHeight: base.minHeight + vertical * 2 }
        : {}),
      paddingTop: (base.paddingTop ?? baseVertical) + vertical,
      paddingBottom: (base.paddingBottom ?? baseVertical) + vertical,
      ...(fixedWidth
        ? {}
        : {
            paddingLeft: (base.paddingLeft ?? baseHorizontal) + horizontal,
            paddingRight: (base.paddingRight ?? baseHorizontal) + horizontal,
          }),
    },
  ];
}

export const AppPressable = forwardRef<React.ElementRef<typeof NativePressable>, PressableProps>(
  ({ children, style, ...props }, ref) => {
    const spacing = useSquadButtonSpacing();
    const option = BUTTON_SPACING_OPTIONS.find((item) => item.id === spacing);
    const canExpand = !!option && hasTextChild(children);

    const adjustedStyle = canExpand
      ? (state: PressableStateCallbackType) =>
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
