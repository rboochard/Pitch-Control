import type { ComponentProps, ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { TEXT_ROLE_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

export const TOP_MENU_CONTROL_MIN_HEIGHT = 44;
export const TOP_MENU_CONTROL_RADIUS = 11;
/** Keep the icon, label and chevron readable when the row is narrow. */
export const TOP_MENU_CONTROL_MIN_WIDTH = 112;

type TopMenuPalette = {
  backgroundColor: string;
  borderColor: string;
  iconColor: string;
  textColor: string;
  chevronColor: string;
};

/** Shared single-line button treatment for a page's top-level menu choices. */
export function TopMenuButton({
  label,
  icon,
  expanded,
  palette,
  onPress,
  testID,
  accessibilityLabel,
  controls,
  disabled = false,
  selected,
  style,
  leadingAccessory,
  titleGroupTestID,
  iconTestID,
  labelTestID,
  chevronProgress,
  chevronOpen,
  compact = false,
}: {
  label: string;
  icon: ComponentProps<typeof Feather>['name'];
  expanded: boolean;
  palette: TopMenuPalette;
  onPress: () => void;
  testID?: string;
  accessibilityLabel?: string;
  controls?: string;
  disabled?: boolean;
  selected?: boolean;
  style?: StyleProp<ViewStyle>;
  leadingAccessory?: ReactNode;
  titleGroupTestID?: string;
  iconTestID?: string;
  labelTestID?: string;
  /** Shared 0..1 value that turns the chevron with the menu open and close moves. */
  chevronProgress?: SharedValue<number>;
  /** When set, the chevron turns toward up while this is true. */
  chevronOpen?: boolean;
  /** Tighter padding and gaps, so four short buttons fit on one phone row. */
  compact?: boolean;
}) {
  const chevronTurned = chevronOpen ?? expanded;
  const chevronStyle = useAnimatedStyle(() => {
    const turn = chevronProgress ? chevronProgress.value : 1;
    return {
      transform: [{ rotate: `${chevronTurned ? turn * 180 : 0}deg` }],
    };
  }, [chevronProgress, chevronTurned]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ expanded, disabled, ...(selected === undefined ? {} : { selected }) }}
      aria-expanded={expanded}
      aria-controls={controls}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        compact && styles.compactButton,
        style,
        {
          backgroundColor: palette.backgroundColor,
          borderColor: palette.borderColor,
          opacity: disabled ? 0.5 : 1,
        },
      ]}
      testID={testID}
    >
      <View style={styles.buttonContent}>
        <View style={styles.titleSlot}>
          <View style={[styles.titleGroup, compact && styles.compactTitleGroup]} testID={titleGroupTestID}>
            {leadingAccessory}
            <Feather name={icon} size={compact ? 14 : 15} color={palette.iconColor} testID={iconTestID} />
            <Text numberOfLines={1} style={[styles.buttonLabel, { color: palette.textColor }]} testID={labelTestID}>
              {label}
            </Text>
          </View>
        </View>
        <Animated.View style={[styles.chevronSlot, chevronStyle]}>
          <Feather name="chevron-down" size={14} color={palette.chevronColor} />
        </Animated.View>
      </View>
    </Pressable>
  );
}

/** Shared spacing and layout for a page's top-level menu choices. */
export function TopMenuRow({
  children,
  testID,
  style,
}: {
  children: ReactNode;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.row, style]} testID={testID}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'stretch', flexWrap: 'wrap', gap: 7 },
  button: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: TOP_MENU_CONTROL_MIN_WIDTH,
    minWidth: TOP_MENU_CONTROL_MIN_WIDTH,
    minHeight: TOP_MENU_CONTROL_MIN_HEIGHT,
    borderWidth: 1,
    borderRadius: TOP_MENU_CONTROL_RADIUS,
    paddingHorizontal: 8,
    paddingVertical: 4,
    justifyContent: 'center',
  },
  // Narrower side padding keeps the icon and label at the same 8px offset
  // before the full-width chevron slot as the standard button.
  compactButton: { paddingHorizontal: 1 },
  buttonContent: { width: '100%', flexDirection: 'row', alignItems: 'center' },
  titleSlot: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center' },
  titleGroup: { maxWidth: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  compactTitleGroup: { gap: 2 },
  buttonLabel: { flexShrink: 1, fontSize: TEXT_ROLE_SIZE.controlLabel, lineHeight: 16, fontWeight: TEXT_WEIGHT.bold, textAlign: 'center' },
  chevronSlot: { width: 16, alignItems: 'flex-end', justifyContent: 'center' },
});
