import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { Feather } from '@expo/vector-icons';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { useColors } from '@/hooks/useColors';
import { TEXT_ROLE_SIZE, TEXT_WEIGHT } from '@/constants/typography';

const BUTTON_SIZE = 44;
const BUTTON_GAP = 6;
const RAIL_WIDTH = BUTTON_SIZE;

export type ProgressiveMenuItem = {
  id: string;
  label: string;
  icon: ComponentProps<typeof Feather>['name'];
  testID: string;
  accessibilityLabel?: string;
  disabled?: boolean;
  warning?: boolean;
};

/**
 * Keeps menu icons in a slim vertical rail. The selected menu grows rightward
 * from its icon and reveals its label and options below it.
 */
export function ProgressiveMenuRail({
  items,
  activeId,
  onSelect,
  panel,
  testID,
  panelTestID,
}: {
  items: ProgressiveMenuItem[];
  activeId: string | null;
  onSelect: (id: string | null) => void;
  panel?: ReactNode;
  testID?: string;
  panelTestID?: string;
}) {
  const colors = useColors();
  const [layoutWidth, setLayoutWidth] = useState(0);
  const expansion = useSharedValue(0);
  const activeIndex = items.findIndex((item) => item.id === activeId);
  const activeItem = items[activeIndex];
  const expandedWidth = Math.max(0, layoutWidth - RAIL_WIDTH);

  useEffect(() => {
    expansion.value = withTiming(activeItem ? 1 : 0, { duration: 220 });
  }, [activeId, expansion]);

  const expansionStyle = useAnimatedStyle(() => ({
    width: expansion.value * expandedWidth,
  }));

  const contentStyle = useAnimatedStyle(() => ({
    opacity: expansion.value,
    transform: [{ translateX: -10 * (1 - expansion.value) }],
  }));

  const measureRail = (event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;
    setLayoutWidth((current) => Math.abs(current - nextWidth) < 1 ? current : nextWidth);
  };

  return (
    <View style={styles.workspace} onLayout={measureRail} testID={testID}>
      <View style={styles.iconRail} testID={testID ? `${testID}-icons` : undefined}>
        {items.map((item) => {
          const selected = activeId === item.id;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={item.accessibilityLabel ?? item.label}
              accessibilityState={{ selected, expanded: selected, disabled: item.disabled }}
              aria-expanded={selected}
              aria-controls={selected ? panelTestID : undefined}
              disabled={item.disabled}
              onPress={() => onSelect(selected ? null : item.id)}
              style={[
                styles.iconButton,
                {
                  backgroundColor: selected ? colors.secondary : colors.card,
                  borderColor: selected ? colors.primary : colors.border,
                  borderTopRightRadius: selected ? 0 : 11,
                  borderBottomRightRadius: selected ? 0 : 11,
                  opacity: item.disabled ? 0.5 : 1,
                },
              ]}
              testID={item.testID}
            >
              <Feather
                name={item.icon}
                size={17}
                color={selected ? colors.primary : colors.mutedForeground}
              />
              {item.warning ? (
                <Feather name="alert-circle" size={12} color={colors.primary} style={styles.warningIcon} />
              ) : null}
            </Pressable>
          );
        })}
      </View>

      <Animated.View style={[styles.expansionClip, expansionStyle]} pointerEvents={activeItem ? 'auto' : 'none'}>
        {activeItem ? (
          <Animated.View
            style={[
              styles.expansionContent,
              { width: expandedWidth, paddingTop: activeIndex * (BUTTON_SIZE + BUTTON_GAP) },
              contentStyle,
            ]}
          >
            <View style={[styles.expandedTitle, { backgroundColor: colors.secondary, borderColor: colors.primary }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Collapse ${activeItem.label} options`}
                accessibilityState={{ expanded: true }}
                aria-expanded
                aria-controls={panelTestID}
                onPress={() => onSelect(null)}
                style={styles.expandedTitleButton}
                testID={`${activeItem.testID}-expanded`}
              >
                <Text
                  numberOfLines={1}
                  style={[styles.expandedTitleText, { color: colors.foreground }]}
                  testID={`${activeItem.testID}-title`}
                >
                  {activeItem.label}
                </Text>
                <Feather name="chevron-up" size={15} color={colors.foreground} />
              </Pressable>
            </View>
            <View
              nativeID={panelTestID}
              style={styles.menuPanel}
              testID={panelTestID}
            >
              {panel}
            </View>
          </Animated.View>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  workspace: { width: '100%', flexDirection: 'row', alignItems: 'flex-start' },
  iconRail: { width: RAIL_WIDTH, alignItems: 'stretch', gap: BUTTON_GAP },
  iconButton: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderWidth: 1,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  warningIcon: { position: 'absolute', top: 2, right: 2 },
  expansionClip: { overflow: 'hidden', minWidth: 0 },
  expansionContent: { minWidth: 0 },
  expandedTitle: {
    height: BUTTON_SIZE,
    borderWidth: 1,
    borderLeftWidth: 0,
    borderTopRightRadius: 11,
    borderBottomRightRadius: 11,
    justifyContent: 'center',
  },
  expandedTitleButton: {
    flexDirection: 'row',
    minWidth: 0,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 10,
  },
  expandedTitleText: {
    flex: 1,
    minWidth: 0,
    fontSize: TEXT_ROLE_SIZE.controlLabel,
    fontWeight: TEXT_WEIGHT.bold,
  },
  menuPanel: { width: '100%', minWidth: 0 },
});
