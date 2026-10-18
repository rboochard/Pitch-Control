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
} from '@/constants/uiPreferences';
import { useSquadButtonSpacing, useSquadInterfaceScale, useSquadTextSize } from '@/store/SquadContext';
import {
  applyTypographyPreviewStyle,
  getTypographySignature,
  getTypographyTextKey,
  useTypographyPreview,
} from '@/components/TypographyPreviewContext';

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
    const typographyPreview = useTypographyPreview();
    const textScale = (UI_TEXT_SIZE_OPTIONS.find((option) => option.id === size)?.scale ?? 1) * interfaceScale;
    const flattened = StyleSheet.flatten(style);
    const scaled = getScaledTextStyle(style, textScale);
    const signature = getTypographySignature(flattened?.fontSize, flattened?.fontWeight, flattened?.fontFamily);
    const previewTextKey = signature && getTypographyTextKey(signature, props.children);
    const scopedTextKey = previewTextKey && typographyPreview?.screen
      ? `${typographyPreview.screen}::${previewTextKey}`
      : undefined;
    const sharedTextKey = previewTextKey ? `Shared UI::${previewTextKey}` : undefined;
    const previewField = previewTextKey
      ? (scopedTextKey ? typographyPreview?.fieldsByTextAndSignature[scopedTextKey] : undefined) ??
        (sharedTextKey ? typographyPreview?.fieldsByTextAndSignature[sharedTextKey] : undefined) ??
        typographyPreview?.fieldsByTextAndSignature[previewTextKey] ??
        (signature ? typographyPreview?.uniqueFieldBySignature[signature] : undefined)
      : signature ? typographyPreview?.uniqueFieldBySignature[signature] : undefined;
    const previewStyle = signature && typographyPreview?.stylesBySignature[signature]
      ? applyTypographyPreviewStyle(scaled, flattened, typographyPreview, props.children)
      : scaled;
    const onPress = typographyPreview
      ? previewField && typographyPreview.onSelectElement
        ? () => typographyPreview.onSelectElement(previewField)
        : undefined
      : props.onPress;
    return <NativeText {...props} ref={ref} onPress={onPress} style={previewStyle} />;
  },
);
AppText.displayName = 'AppText';

export const AppTextInput = forwardRef<
  React.ElementRef<typeof NativeTextInput>,
  TextInputProps
>(({ style, ...props }, ref) => {
  const size = useSquadTextSize();
  const interfaceScale = getInterfaceScaleFactor(useSquadInterfaceScale());
  const typographyPreview = useTypographyPreview();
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
  const signature = getTypographySignature(flattened?.fontSize, flattened?.fontWeight, flattened?.fontFamily);
  const previewStyle = signature && typographyPreview?.stylesBySignature[signature]
    ? applyTypographyPreviewStyle(scaled, flattened, typographyPreview)
    : scaled;
  return <NativeTextInput {...props} editable={typographyPreview ? false : props.editable} ref={ref} style={previewStyle} />;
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

export const AppPressable = forwardRef<React.ElementRef<typeof NativePressable>, PressableProps>(
  ({ children, style, ...props }, ref) => {
    const typographyPreview = useTypographyPreview();
    const spacing = useSquadButtonSpacing();
    const interfaceScale = getInterfaceScaleFactor(useSquadInterfaceScale());
    const option = BUTTON_SPACING_OPTIONS.find((item) => item.id === spacing);
    const canExpand = !!option && typeof children !== 'function' && hasTextChild(children);
    const adjustedStyle = (state: PressableStateCallbackType): StyleProp<ViewStyle> => {
      const scaledStyle = scalePressableStyle(style, state, interfaceScale);
      return canExpand && option
        ? getButtonSpacingStyle(scaledStyle, state, option.extraVertical, option.extraHorizontal)
        : scaledStyle;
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
        disabled={typographyPreview ? true : props.disabled}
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
