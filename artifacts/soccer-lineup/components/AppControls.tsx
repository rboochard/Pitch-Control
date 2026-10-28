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
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import {
  adjustButtonPadding,
  BUTTON_SPACING_OPTIONS,
  expandCompactHitSlop,
  getInterfaceScaleFactor,
  scaleUiLayoutMetrics,
  UI_TEXT_SIZE_OPTIONS,
  type AppButtonStyle,
} from '@/constants/uiPreferences';
import { useSquadButtonSpacing, useSquadButtonStyle, useSquadInterfaceScale, useSquadTextSize } from '@/store/SquadContext';
function getScaledTextStyle(style: StyleProp<TextStyle> | undefined, textScale: number): TextStyle {
  const flattened = StyleSheet.flatten(style);
  const scaledStyle: TextStyle = flattened ? { ...flattened } : {};

  if (typeof scaledStyle.fontSize === 'number') {
    scaledStyle.fontSize = Math.max(8, Math.round(scaledStyle.fontSize * textScale));
  }
  if (typeof scaledStyle.lineHeight === 'number') {
    scaledStyle.lineHeight = Math.max(10, Math.round(scaledStyle.lineHeight * textScale));
  }
  if (typeof scaledStyle.letterSpacing === 'number') {
    scaledStyle.letterSpacing *= textScale;
  }
  return scaledStyle;
}

export const AppText = forwardRef<React.ElementRef<typeof NativeText>, TextProps>(
  ({ style, ...props }, ref) => {
    const size = useSquadTextSize();
    const interfaceScale = getInterfaceScaleFactor(useSquadInterfaceScale());
    const textScale = (UI_TEXT_SIZE_OPTIONS.find((option) => option.id === size)?.scale ?? 1) * interfaceScale;
    const scaled = getScaledTextStyle(style, textScale);
    return <NativeText {...props} ref={ref} style={scaled} />;
  },
);
AppText.displayName = 'AppText';

export const AppTextInput = forwardRef<
  React.ElementRef<typeof NativeTextInput>,
  TextInputProps
>(({ style, ...props }, ref) => {
  const size = useSquadTextSize();
  const interfaceScale = getInterfaceScaleFactor(useSquadInterfaceScale());
  const textScale = (UI_TEXT_SIZE_OPTIONS.find((option) => option.id === size)?.scale ?? 1) * interfaceScale;
  const spacing = useSquadButtonSpacing();
  const option = BUTTON_SPACING_OPTIONS.find((item) => item.id === spacing);
  const flattened = StyleSheet.flatten(style);
  const scaledFlattened = flattened ? scaleUiLayoutMetrics(flattened, interfaceScale) : undefined;
  const layoutStyle = scaledFlattened ?? style;
  const numeric = (...values: unknown[]) => {
    const value = values.find((candidate) => typeof candidate === 'number');
    return typeof value === 'number' ? value : 0;
  };
  const horizontal = option?.extraHorizontal ?? 0;
  const vertical = option?.extraVertical ?? 0;
  const canAdjustSpacing = option && (horizontal !== 0 || vertical !== 0) &&
    flattened?.position !== 'absolute' && !(typeof flattened?.height === 'number' && flattened.height >= 80)
    ? true
    : false;
  const inputStyle = canAdjustSpacing && flattened
    ? [
        layoutStyle,
        adjustButtonPadding(
          {
            minHeight: typeof scaledFlattened?.minHeight === 'number' ? scaledFlattened.minHeight : undefined,
            minWidth: typeof scaledFlattened?.minWidth === 'number' ? scaledFlattened.minWidth : undefined,
            height: typeof scaledFlattened?.height === 'number' ? scaledFlattened.height : undefined,
            width: typeof scaledFlattened?.width === 'number' ? scaledFlattened.width : undefined,
            paddingTop: numeric(scaledFlattened?.paddingTop, scaledFlattened?.paddingVertical, scaledFlattened?.padding),
            paddingBottom: numeric(scaledFlattened?.paddingBottom, scaledFlattened?.paddingVertical, scaledFlattened?.padding),
            paddingLeft: numeric(scaledFlattened?.paddingLeft, scaledFlattened?.paddingHorizontal, scaledFlattened?.padding),
            paddingRight: numeric(scaledFlattened?.paddingRight, scaledFlattened?.paddingHorizontal, scaledFlattened?.padding),
          },
          vertical,
          horizontal,
        ),
      ]
    : layoutStyle;
  const scaled = getScaledTextStyle(inputStyle, textScale);
  return <NativeTextInput {...props} ref={ref} style={scaled} />;
});
AppTextInput.displayName = 'AppTextInput';

function hasTextChild(node: React.ReactNode): boolean {
  if (typeof node === 'string') return node.trim().length > 0;
  if (Array.isArray(node)) return node.some(hasTextChild);
  if (!React.isValidElement<{ children?: React.ReactNode }>(node)) return false;
  if (node.type === AppText) return true;
  return hasTextChild(node.props.children);
}

const SCALABLE_ICON_TYPES = new Set<unknown>([Feather, Ionicons, MaterialCommunityIcons]);

function scaleIconChildren(children: React.ReactNode, scale: number): React.ReactNode {
  if (scale === 1) return children;
  return React.Children.map(children, (child) => {
    if (!React.isValidElement(child)) return child;
    const childProps = child.props as { size?: unknown; children?: React.ReactNode };
    if (SCALABLE_ICON_TYPES.has(child.type) && typeof childProps.size === 'number') {
      return React.cloneElement(child as React.ReactElement<{ size?: number }>, {
        size: Math.max(8, Math.round(childProps.size * scale)),
      });
    }
    if (childProps.children === undefined) return child;
    return React.cloneElement(
      child as React.ReactElement<{ children?: React.ReactNode }>,
      { children: scaleIconChildren(childProps.children, scale) },
    );
  });
}

function scalePressableStyle(
  style: PressableProps['style'],
  state: PressableStateCallbackType,
  scale: number,
): StyleProp<ViewStyle> {
  const original = typeof style === 'function' ? style(state) : style;
  if (scale === 1 || !original) return original;
  const flattened = StyleSheet.flatten(original);
  return flattened ? scaleUiLayoutMetrics(flattened, scale) : original;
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

function getButtonDepthStyle(
  style: PressableProps['style'],
  state: PressableStateCallbackType,
  buttonStyle: AppButtonStyle,
): StyleProp<ViewStyle> {
  const original = typeof style === 'function' ? style(state) : style;
  if (!original || buttonStyle === 'flat') return original;

  const flattened = StyleSheet.flatten(original);
  const background = flattened?.backgroundColor;
  if (
    typeof background !== 'string' ||
    background === 'transparent' ||
    flattened?.position === 'absolute' ||
    (typeof flattened?.height === 'number' && flattened.height >= 80) ||
    (typeof flattened?.minHeight === 'number' && flattened.minHeight >= 80) ||
    (typeof flattened?.borderRadius !== 'number' && typeof flattened?.borderRadius !== 'string')
  ) {
    return original;
  }

  if (buttonStyle === 'bubble') {
    const currentRadius = typeof flattened.borderRadius === 'number' ? flattened.borderRadius : 0;
    const currentBorderWidth = typeof flattened.borderWidth === 'number' ? flattened.borderWidth : 0;
    const height = typeof flattened.height === 'number'
      ? flattened.height
      : typeof flattened.minHeight === 'number'
        ? flattened.minHeight
        : 44;
    const radius = Math.max(currentRadius, Math.ceil(Math.min(Math.max(height, 40), 64) / 2));
    return [
      original,
      {
        borderRadius: radius,
        borderTopWidth: Math.max(typeof flattened.borderTopWidth === 'number' ? flattened.borderTopWidth : currentBorderWidth, 1),
        borderBottomWidth: Math.max(typeof flattened.borderBottomWidth === 'number' ? flattened.borderBottomWidth : currentBorderWidth, 2),
        borderLeftWidth: Math.max(typeof flattened.borderLeftWidth === 'number' ? flattened.borderLeftWidth : currentBorderWidth, 1),
        borderRightWidth: Math.max(typeof flattened.borderRightWidth === 'number' ? flattened.borderRightWidth : currentBorderWidth, 1),
        borderTopColor: 'rgba(255, 255, 255, 0.42)',
        borderLeftColor: 'rgba(255, 255, 255, 0.18)',
        borderBottomColor: 'rgba(0, 0, 0, 0.32)',
        borderRightColor: 'rgba(0, 0, 0, 0.12)',
        boxShadow: state.pressed
          ? '0px 1px 2px rgba(0, 0, 0, 0.18)'
          : '0px 3px 6px rgba(0, 0, 0, 0.24)',
      },
    ];
  }

  const shadow = buttonStyle === 'soft-lift'
    ? state.pressed
      ? '0px 1px 2px rgba(0, 0, 0, 0.14)'
      : '0px 2px 4px rgba(0, 0, 0, 0.22)'
    : state.pressed
      ? '0px 1px 0px rgba(0, 0, 0, 0.2)'
      : '0px 4px 0px rgba(0, 0, 0, 0.28)';

  return [original, { boxShadow: shadow }];
}

export const AppPressable = forwardRef<React.ElementRef<typeof NativePressable>, PressableProps>(
  ({ children, style, ...props }, ref) => {
    const spacing = useSquadButtonSpacing();
    const buttonStyle = useSquadButtonStyle();
    const interfaceScale = getInterfaceScaleFactor(useSquadInterfaceScale());
    const option = BUTTON_SPACING_OPTIONS.find((item) => item.id === spacing);
    const canExpand = !!option && typeof children !== 'function' && hasTextChild(children);
    const adjustedStyle = (state: PressableStateCallbackType): StyleProp<ViewStyle> => {
      const scaledStyle = scalePressableStyle(style, state, interfaceScale);
      const depthStyle = canExpand
        ? getButtonDepthStyle(scaledStyle, state, buttonStyle)
        : scaledStyle;
      return canExpand && option
        ? getButtonSpacingStyle(depthStyle, state, option.extraVertical, option.extraHorizontal)
        : depthStyle;
    };
    const scaledChildren: PressableProps['children'] = typeof children === 'function'
      ? (state) => scaleIconChildren(children(state), interfaceScale)
      : scaleIconChildren(children, interfaceScale);

    const scaleHitSlop = expandCompactHitSlop(
      props.hitSlop,
      interfaceScale < 1 || spacing === 'compact',
    );

    return (
      <NativePressable
        {...props}
        ref={ref}
        hitSlop={scaleHitSlop}
        style={adjustedStyle}
      >
        {scaledChildren}
      </NativePressable>
    );
  },
);
AppPressable.displayName = 'AppPressable';
