import React, { forwardRef, useState } from 'react';
import {
  Platform,
  Pressable as NativePressable,
  Text as NativeText,
  TextInput as NativeTextInput,
  StyleSheet,
  View,
  type PressableProps,
  type PressableStateCallbackType,
  type StyleProp,
  type TextProps,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import {
  adjustButtonPadding,
  BUTTON_SPACING_OPTIONS,
  type AppButtonOutline,
  type AppButtonShape,
  type AppButtonTexture,
  expandCompactHitSlop,
  getInterfaceScaleFactor,
  scaleUiLayoutMetrics,
  UI_TEXT_SIZE_OPTIONS,
} from '@/constants/uiPreferences';
import { useColors } from '@/hooks/useColors';
import { useSquadButtonAppearance, useSquadButtonSpacing, useSquadInterfaceScale, useSquadTextSize } from '@/store/SquadContext';
import { MOTION_DURATION, MOTION_EASING, PRESS_FEEDBACK } from '@/components/motion';

const AnimatedPressable = Animated.createAnimatedComponent(NativePressable);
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

function getGuideTextColor(color: string): string {
  const match = /^#([0-9a-f]{6})$/i.exec(color);
  if (!match) return color;
  const hex = match[1];
  const red = Number.parseInt(hex.slice(0, 2), 16);
  const green = Number.parseInt(hex.slice(2, 4), 16);
  const blue = Number.parseInt(hex.slice(4, 6), 16);
  return `rgba(${red}, ${green}, ${blue}, 0.68)`;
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
>(({ style, placeholderTextColor, ...props }, ref) => {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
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
  return (
    <NativeTextInput
      {...props}
      ref={ref}
      onFocus={(event) => {
        setFocused(true);
        props.onFocus?.(event);
      }}
      onBlur={(event) => {
        setFocused(false);
        props.onBlur?.(event);
      }}
      placeholderTextColor={getGuideTextColor(
        typeof placeholderTextColor === 'string' ? placeholderTextColor : colors.mutedForeground,
      )}
      style={[
        scaled,
        Platform.OS === 'web' ? webInputStyles.webTextInput : null,
        focused ? { borderColor: colors.primary } : null,
      ]}
    />
  );
});
AppTextInput.displayName = 'AppTextInput';

const webInputStyles = StyleSheet.create({
  webTextInput: {
    boxSizing: 'border-box',
    maxWidth: '100%',
    minWidth: 0,
    outlineStyle: 'none' as TextStyle['outlineStyle'],
    outlineWidth: 0,
    outlineColor: 'transparent',
  },
});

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

type ButtonAppearance = {
  shape: AppButtonShape;
  texture: AppButtonTexture;
  outline: AppButtonOutline;
};

function getButtonShapeRadius(
  flattened: ViewStyle,
  shape: AppButtonShape,
  themeRadius: number,
): number | string | undefined {
  const currentRadius = flattened.borderRadius;
  const height = typeof flattened.height === 'number'
    ? flattened.height
    : typeof flattened.minHeight === 'number'
      ? flattened.minHeight
      : 44;
  if (shape === 'theme') return typeof currentRadius === 'string' || typeof currentRadius === 'number'
    ? currentRadius
    : undefined;
  if (shape === 'rounded') return Math.min(themeRadius, Math.max(6, Math.ceil(height / 3)));
  if (shape === 'pill') return Math.max(typeof currentRadius === 'number' ? currentRadius : 0, Math.ceil(height / 2));
  return 7;
}

function isThemedButtonSurface(
  style: PressableProps['style'],
  state: PressableStateCallbackType,
): boolean {
  const original = typeof style === 'function' ? style(state) : style;
  const flattened = StyleSheet.flatten(original);
  return !!flattened &&
    typeof flattened.backgroundColor === 'string' &&
    flattened.backgroundColor !== 'transparent' &&
    flattened.position !== 'absolute' &&
    !(typeof flattened.height === 'number' && flattened.height >= 80) &&
    !(typeof flattened.minHeight === 'number' && flattened.minHeight >= 80);
}

function getGlossCornerRadius(
  flattened: ViewStyle,
  appearance: ButtonAppearance,
  themeRadius: number,
  side: 'left' | 'right',
): ViewStyle['borderTopLeftRadius'] {
  const radius = appearance.shape === 'theme'
    ? (side === 'left' ? flattened.borderTopLeftRadius : flattened.borderTopRightRadius) ??
      flattened.borderRadius ?? 0
    : getButtonShapeRadius(flattened, appearance.shape, themeRadius) ?? 0;
  return typeof radius === 'number' ? Math.max(0, radius - 2) : radius;
}

function getButtonAppearanceStyle(
  style: PressableProps['style'],
  state: PressableStateCallbackType,
  appearance: ButtonAppearance,
  themeRadius: number,
  colors: ReturnType<typeof useColors>,
): StyleProp<ViewStyle> {
  const original = typeof style === 'function' ? style(state) : style;
  if (!original) return original;

  const flattened = StyleSheet.flatten(original);
  if (!flattened || !isThemedButtonSurface(style, state)) return original;

  const shapeStyle: ViewStyle = appearance.shape === 'theme'
    ? {}
    : { borderRadius: getButtonShapeRadius(flattened, appearance.shape, themeRadius) };
  const textureStyle: ViewStyle = appearance.texture === 'soft'
    ? {
        boxShadow: state.pressed
          ? '0px 1px 2px rgba(0, 0, 0, 0.14)'
          : '0px 2px 5px rgba(0, 0, 0, 0.22)',
      }
    : appearance.texture === 'raised'
      ? {
          position: 'relative',
          boxShadow: state.pressed
            ? '0px 1px 2px rgba(0, 0, 0, 0.18)'
            : '0px 2px 0px rgba(0, 0, 0, 0.28), 0px 5px 8px rgba(0, 0, 0, 0.22)',
        }
      : {};
  const outlineStyle: ViewStyle = appearance.outline === 'subtle'
    ? {
        borderWidth: 1,
        borderTopWidth: 1,
        borderRightWidth: 1,
        borderBottomWidth: 1,
        borderLeftWidth: 1,
        borderColor: colors.border,
        borderTopColor: colors.border,
        borderRightColor: colors.border,
        borderBottomColor: colors.border,
        borderLeftColor: colors.border,
      }
    : appearance.outline === 'bold'
      ? {
          borderWidth: 2,
          borderTopWidth: 2,
          borderRightWidth: 2,
          borderBottomWidth: 2,
          borderLeftWidth: 2,
          borderColor: flattened.backgroundColor === colors.primary
            ? colors.primaryForeground
            : colors.primary,
          borderTopColor: flattened.backgroundColor === colors.primary
            ? colors.primaryForeground
            : colors.primary,
          borderRightColor: flattened.backgroundColor === colors.primary
            ? colors.primaryForeground
            : colors.primary,
          borderBottomColor: flattened.backgroundColor === colors.primary
            ? colors.primaryForeground
            : colors.primary,
          borderLeftColor: flattened.backgroundColor === colors.primary
            ? colors.primaryForeground
            : colors.primary,
        }
      : appearance.outline === 'none'
        ? {
            borderWidth: 0,
            borderTopWidth: 0,
            borderRightWidth: 0,
            borderBottomWidth: 0,
            borderLeftWidth: 0,
            borderColor: 'transparent',
            borderTopColor: 'transparent',
            borderRightColor: 'transparent',
            borderBottomColor: 'transparent',
            borderLeftColor: 'transparent',
          }
        : {};

  return [original, shapeStyle, textureStyle, outlineStyle];
}

export function AppPressable({ children, style, onPressIn, onPressOut, ...props }: PressableProps) {
    const colors = useColors();
    const reduceMotion = useReducedMotion();
    const pressProgress = useSharedValue(0);
    const spacing = useSquadButtonSpacing();
    const appearance = useSquadButtonAppearance();
    const interfaceScale = getInterfaceScaleFactor(useSquadInterfaceScale());
    const option = BUTTON_SPACING_OPTIONS.find((item) => item.id === spacing);
    const idleState = { pressed: false, hovered: false, focused: false } as PressableStateCallbackType;
    const shouldAnimatePress = isThemedButtonSurface(style, idleState) && props.disabled !== true;
    const unpressedChildren = typeof children === 'function' ? children(idleState) : children;
    const canExpand = !!option && hasTextChild(unpressedChildren);
    const adjustedStyle = (state: PressableStateCallbackType): StyleProp<ViewStyle> => {
      const scaledStyle = scalePressableStyle(style, state, interfaceScale);
      const depthStyle = canExpand
        ? getButtonAppearanceStyle(scaledStyle, state, appearance, colors.radius, colors)
        : scaledStyle;
      return canExpand && option
        ? getButtonSpacingStyle(depthStyle, state, option.extraVertical, option.extraHorizontal)
        : depthStyle;
    };
    const pressMotionStyle = useAnimatedStyle(() => ({
      opacity: 1 - (1 - PRESS_FEEDBACK.opacity) * pressProgress.value,
      transform: [{ scale: 1 - (1 - PRESS_FEEDBACK.scale) * pressProgress.value }],
    }));
    const handlePressIn: NonNullable<PressableProps['onPressIn']> = (event) => {
      if (shouldAnimatePress && !reduceMotion) {
        pressProgress.value = withTiming(1, {
          duration: MOTION_DURATION.pressIn,
          easing: MOTION_EASING.enter,
        });
      }
      onPressIn?.(event);
    };
    const handlePressOut: NonNullable<PressableProps['onPressOut']> = (event) => {
      pressProgress.value = withTiming(0, {
        duration: !shouldAnimatePress || reduceMotion ? 0 : MOTION_DURATION.pressOut,
        easing: MOTION_EASING.settle,
      });
      onPressOut?.(event);
    };
    const scaledChildren: PressableProps['children'] = typeof children === 'function'
      ? (state) => scaleIconChildren(children(state), interfaceScale)
      : scaleIconChildren(children, interfaceScale);
    const unpressedSurface = StyleSheet.flatten(
      typeof style === 'function' ? style(idleState) : style,
    );
    const showRaisedGloss = canExpand && appearance.texture === 'raised' &&
      isThemedButtonSurface(style, idleState);
    const glossTopLeftRadius = showRaisedGloss && unpressedSurface
      ? getGlossCornerRadius(unpressedSurface, appearance, colors.radius, 'left')
      : 0;
    const glossTopRightRadius = showRaisedGloss && unpressedSurface
      ? getGlossCornerRadius(unpressedSurface, appearance, colors.radius, 'right')
      : 0;
    const addGloss = (content: React.ReactNode) => (
      <>
        {showRaisedGloss ? (
          <View
            pointerEvents="none"
            testID="raised-button-gloss"
            style={[styles.raisedButtonGloss, {
              borderTopLeftRadius: glossTopLeftRadius,
              borderTopRightRadius: glossTopRightRadius,
            }]}
          />
        ) : null}
        {content}
      </>
    );
    const renderedChildren: PressableProps['children'] = typeof scaledChildren === 'function'
      ? (state) => addGloss(scaledChildren(state))
      : addGloss(scaledChildren);

    const scaleHitSlop = expandCompactHitSlop(
      props.hitSlop,
      interfaceScale < 1 || spacing === 'compact',
    );

    return (
      <AnimatedPressable
        {...props}
        hitSlop={scaleHitSlop}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={(state: PressableStateCallbackType) => [
          adjustedStyle(state),
          shouldAnimatePress ? pressMotionStyle : null,
        ]}
      >
        {renderedChildren}
      </AnimatedPressable>
    );
}
AppPressable.displayName = 'AppPressable';

const styles = StyleSheet.create({
  raisedButtonGloss: {
    position: 'absolute',
    left: 2,
    right: 2,
    top: 1,
    height: '44%',
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.14)',
  },
});
