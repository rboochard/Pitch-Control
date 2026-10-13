import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { adjustButtonPadding, BUTTON_SPACING_OPTIONS } from '@/constants/uiPreferences';
import { useSquadButtonSpacing } from '@/store/SquadContext';

export function useCompactCardStyle() {
  const spacing = useSquadButtonSpacing();
  const option = BUTTON_SPACING_OPTIONS.find((item) => item.id === spacing);
  const vertical = option?.extraVertical ?? 0;
  const horizontal = option?.extraHorizontal ?? 0;

  return (style: StyleProp<ViewStyle>): StyleProp<ViewStyle> => {
    if (vertical === 0 && horizontal === 0) return style;
    const flattened = StyleSheet.flatten(style);
    if (
      !flattened ||
      flattened.position === 'absolute' ||
      (typeof flattened.height === 'number' && flattened.height >= 80) ||
      (typeof flattened.minHeight === 'number' && flattened.minHeight >= 80)
    ) {
      return style;
    }

    const numeric = (...values: unknown[]) => {
      const value = values.find((candidate) => typeof candidate === 'number');
      return typeof value === 'number' ? value : 0;
    };
    const adjusted = adjustButtonPadding(
      {
        height: typeof flattened.height === 'number' ? flattened.height : undefined,
        minHeight: typeof flattened.minHeight === 'number' ? flattened.minHeight : undefined,
        paddingTop: numeric(flattened.paddingTop, flattened.paddingVertical, flattened.padding),
        paddingBottom: numeric(flattened.paddingBottom, flattened.paddingVertical, flattened.padding),
        paddingLeft: numeric(flattened.paddingLeft, flattened.paddingHorizontal, flattened.padding),
        paddingRight: numeric(flattened.paddingRight, flattened.paddingHorizontal, flattened.padding),
      },
      vertical,
      horizontal,
    );
    return [style, adjusted];
  };
}
