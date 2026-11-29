import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Feather } from '@expo/vector-icons';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { ScrollView, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { useColors } from '@/hooks/useColors';
import { TEXT_ROLE_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { MOTION_DURATION, MOTION_EASING } from '@/components/motion';

const BUTTON_SIZE = 44;
const BUTTON_GAP = 6;
const RAIL_WIDTH = BUTTON_SIZE;
const RAIL_CONTENT_GAP = 8;
const OPTIONS_GAP = 12;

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
 * from its icon and reveals its label and scrollable options below it.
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
  const reduceMotion = useReducedMotion();
  const { height: windowHeight } = useWindowDimensions();
  const [layoutWidth, setLayoutWidth] = useState(0);
  const [panelTopInWindow, setPanelTopInWindow] = useState<number | null>(null);
  const panelViewportRef = useRef<View>(null);
  const expansion = useSharedValue(0);
  const menuSwitchProgress = useSharedValue(1);
  const activeMenuOffset = useSharedValue(Math.max(0, items.findIndex((item) => item.id === activeId)) * (BUTTON_SIZE + BUTTON_GAP));
  const previousActiveId = useRef(activeId);
  const activeIndex = items.findIndex((item) => item.id === activeId);
  const activeItem = items[activeIndex];
  const expandedWidth = Math.max(0, layoutWidth - RAIL_WIDTH - RAIL_CONTENT_GAP);
  const maxPanelHeight = Math.max(
    96,
    panelTopInWindow === null ? windowHeight * 0.6 : windowHeight - panelTopInWindow - 12,
  );

  useEffect(() => {
    expansion.value = withTiming(activeItem ? 1 : 0, {
      duration: reduceMotion ? 0 : MOTION_DURATION.menuExpand,
      easing: activeItem ? MOTION_EASING.enter : MOTION_EASING.settle,
    });
  }, [activeId, expansion, activeItem, reduceMotion]);

  useLayoutEffect(() => {
    const previousId = previousActiveId.current;
    previousActiveId.current = activeId;
    activeMenuOffset.value = withTiming(
      Math.max(0, activeIndex) * (BUTTON_SIZE + BUTTON_GAP),
      {
        duration: reduceMotion ? 0 : MOTION_DURATION.menuExpand,
        easing: MOTION_EASING.settle,
      },
    );

    if (previousId !== null && activeId !== null && previousId !== activeId) {
      menuSwitchProgress.value = reduceMotion ? 1 : 0;
      menuSwitchProgress.value = withTiming(1, {
        duration: reduceMotion ? 0 : MOTION_DURATION.menuSwitch,
        easing: MOTION_EASING.enter,
      });
    } else {
      menuSwitchProgress.value = 1;
    }
  }, [activeId, activeIndex, activeMenuOffset, menuSwitchProgress, reduceMotion]);

  const expansionStyle = useAnimatedStyle(() => ({
    width: expansion.value * expandedWidth,
  }));

  const contentStyle = useAnimatedStyle(() => ({
    opacity: expansion.value * menuSwitchProgress.value,
    transform: [{
      translateX: -10 * (1 - expansion.value) + 5 * (1 - menuSwitchProgress.value),
    }],
  }));

  const activeMenuOffsetStyle = useAnimatedStyle(() => ({
    paddingTop: activeMenuOffset.value,
  }));

  const measureRail = (event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;
    setLayoutWidth((current) => Math.abs(current - nextWidth) < 1 ? current : nextWidth);
  };
  const measurePanel = () => {
    panelViewportRef.current?.measureInWindow((_x, panelY) => {
      setPanelTopInWindow((current) =>
        current !== null && Math.abs(current - panelY) < 1 ? current : panelY,
      );
    });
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
              { width: expandedWidth },
              activeMenuOffsetStyle,
              contentStyle,
            ]}
            testID={testID ? `${testID}-expanded-content` : undefined}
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
              ref={panelViewportRef}
              nativeID={panelTestID}
              style={[styles.menuPanelViewport, { marginTop: OPTIONS_GAP, maxHeight: maxPanelHeight }]}
              onLayout={measurePanel}
              testID={panelTestID}
            >
              <ScrollView
                style={styles.menuPanel}
                contentContainerStyle={styles.menuPanelContent}
                nestedScrollEnabled
                showsVerticalScrollIndicator={false}
              >
                {panel}
              </ScrollView>
            </View>
          </Animated.View>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  workspace: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    columnGap: RAIL_CONTENT_GAP,
  },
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
    borderRadius: 11,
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
  menuPanelViewport: { width: '100%', minWidth: 0, flexShrink: 1, overflow: 'hidden' },
  menuPanel: { width: '100%', minWidth: 0, maxHeight: '100%' },
  menuPanelContent: { width: '100%', minWidth: 0 },
});
