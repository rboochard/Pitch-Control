import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { adjustButtonPadding, BUTTON_SPACING_OPTIONS, getInterfaceScaleFactor, preserveReadableCardInsets, scaleUiLayoutMetrics } from '@/constants/uiPreferences';
import { useSquadButtonSpacing, useSquadInterfaceScale } from '@/store/SquadContext';

export function useCompactCardStyle() {
  const spacing = useSquadButtonSpacing();
  const interfaceScale = getInterfaceScaleFactor(useSquadInterfaceScale());
  const option = BUTTON_SPACING_OPTIONS.find((item) => item.id === spacing);
  const vertical = option?.extraVertical ?? 0;
  const horizontal = option?.extraHorizontal ?? 0;

  return (style: StyleProp<ViewStyle>): StyleProp<ViewStyle> => {
    const flattened = StyleSheet.flatten(style);
    if (!flattened) return style;
    const scaled = interfaceScale === 1
      ? style
      : scaleUiLayoutMetrics(flattened, interfaceScale);
    if (vertical === 0 && horizontal === 0) return scaled;
    if (
      flattened.position === 'absolute' ||
      (typeof flattened.height === 'number' && flattened.height >= 80) ||
      (typeof flattened.minHeight === 'number' && flattened.minHeight >= 80)
    ) return scaled;

    const numeric = (...values: unknown[]) => {
      const value = values.find((candidate) => typeof candidate === 'number');
      return typeof value === 'number' ? value : 0;
    };
    const scaledFlat = StyleSheet.flatten(scaled);
    const base = {
        height: typeof scaledFlat?.height === 'number' ? scaledFlat.height : undefined,
        minHeight: typeof scaledFlat?.minHeight === 'number' ? scaledFlat.minHeight : undefined,
        paddingTop: numeric(scaledFlat?.paddingTop, scaledFlat?.paddingVertical, scaledFlat?.padding),
        paddingBottom: numeric(scaledFlat?.paddingBottom, scaledFlat?.paddingVertical, scaledFlat?.padding),
        paddingLeft: numeric(scaledFlat?.paddingLeft, scaledFlat?.paddingHorizontal, scaledFlat?.padding),
        paddingRight: numeric(scaledFlat?.paddingRight, scaledFlat?.paddingHorizontal, scaledFlat?.padding),
      };
    const adjusted = adjustButtonPadding(base, vertical, horizontal);
    const readableInsets = vertical < 0 || horizontal < 0
      ? preserveReadableCardInsets(base, adjusted)
      : adjusted;
    return [scaled, readableInsets];
  };
}
