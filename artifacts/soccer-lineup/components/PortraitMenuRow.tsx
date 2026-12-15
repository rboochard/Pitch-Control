import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Feather } from '@expo/vector-icons';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { TopMenuButton, TopMenuRow } from '@/components/TopMenuRow';
import { submenuTogglePalette } from '@/components/submenuChoicePalette';
import { SCREEN_STACK_GAP } from '@/components/ScreenHeader';
import { useColors } from '@/hooks/useColors';
import { PANEL_CLOSE_DURATION, PANEL_OPEN_DURATION, PANEL_SWITCH_DURATION } from '@/constants/motion';

// The space between the button row and the options. It grows and folds with
// the options, so no empty gap stays behind when the menu is closed.
const OPTIONS_GAP = 12;

export type PortraitMenuItem = {
  id: string;
  label: string;
  icon: ComponentProps<typeof Feather>['name'];
  testID: string;
  accessibilityLabel?: string;
  disabled?: boolean;
  controls?: string;
  style?: StyleProp<ViewStyle>;
  titleGroupTestID?: string;
  iconTestID?: string;
  labelTestID?: string;
  leadingAccessory?: ReactNode;
  selected?: boolean;
};

type PortraitMenuRowProps = {
  items: PortraitMenuItem[];
  activeId: string | null;
  onSelect: (id: string | null) => void;
  panel?: ReactNode;
  testID?: string;
};

/**
 * The portrait menu. The buttons stay in a full-width row. The options unfold
 * down from under the row, and the page content below moves down with them.
 * A close folds the options back up into the row. A switch keeps the options
 * open, moves the height straight to the new menu, and fades the new options
 * in. The chevron on the button turns in step with the open and close moves.
 */
export function PortraitMenuRow({
  items,
  activeId,
  onSelect,
  panel,
  testID,
}: PortraitMenuRowProps) {
  const colors = useColors();
  // 0 holds the options folded up, 1 shows them at their full height.
  const progress = useSharedValue(activeId !== null ? 1 : 0);
  // The open panel's height and the options fade, kept apart from progress so
  // a switch can move the height and fade the new options while staying open.
  const revealHeight = useSharedValue(0);
  const optionsOpacity = useSharedValue(0);
  const activeIndex = items.findIndex((item) => item.id === activeId);
  const activeItem = activeIndex >= 0 ? items[activeIndex] : null;
  // Hold the open menu's options as one frozen snapshot while they fold up.
  // The node keeps its identity, so React does not empty it during the close.
  const lastMenuRef = useRef<{ item: PortraitMenuItem; panel?: ReactNode } | null>(null);
  const [closingVisible, setClosingVisible] = useState(false);
  const shownItem = activeItem ?? (closingVisible ? lastMenuRef.current?.item ?? null : null);
  const shownPanel = activeItem ? panel : closingVisible ? lastMenuRef.current?.panel : undefined;
  const shownId = shownItem?.id ?? null;
  const [measured, setMeasured] = useState<{ id: string; height: number } | null>(null);
  // Only use a height measured for the options that are on screen now. A new
  // menu waits for its own measure before it starts to unfold.
  const contentHeight = shownId && measured?.id === shownId ? measured.height : 0;

  const activeIdRef = useRef(activeId);
  activeIdRef.current = activeId;
  const previousActiveIdRef = useRef<string | null>(null);
  const pendingRef = useRef<'none' | 'open' | 'switch'>('none');
  const shownMenuIdRef = useRef<string | null>(null);

  useLayoutEffect(() => {
    if (activeItem) {
      lastMenuRef.current = { item: activeItem, panel };
      setClosingVisible(false);
      // Replacing the open options hides the new ones until their height is
      // known, so they fade in while the panel moves to the new height.
      if (
        shownMenuIdRef.current !== null
        && shownMenuIdRef.current !== activeItem.id
        && activeIdRef.current !== null
      ) {
        optionsOpacity.value = 0;
      }
      shownMenuIdRef.current = activeItem.id;
      return;
    }
    if (lastMenuRef.current) setClosingVisible(true);
  }, [activeItem, panel, optionsOpacity]);

  const clearClosing = () => {
    // A new menu may open before an old close move reports its end.
    if (activeIdRef.current !== null) return;
    lastMenuRef.current = null;
    setClosingVisible(false);
  };

  useEffect(() => {
    const previous = previousActiveIdRef.current;

    if (activeId !== previous) {
      previousActiveIdRef.current = activeId;
      if (activeId === null) {
        pendingRef.current = 'none';
        if (previous === null) return;
        progress.value = withTiming(0, {
          duration: PANEL_CLOSE_DURATION,
          easing: Easing.inOut(Easing.cubic),
        }, (finished) => {
          'worklet';
          if (finished) runOnJS(clearClosing)();
        });
        revealHeight.value = withTiming(0, {
          duration: PANEL_CLOSE_DURATION,
          easing: Easing.inOut(Easing.cubic),
        });
        optionsOpacity.value = withTiming(0, {
          duration: PANEL_CLOSE_DURATION,
          easing: Easing.inOut(Easing.cubic),
        });
        return;
      }
      pendingRef.current = previous === null ? 'open' : 'switch';
      optionsOpacity.value = 0;
    }

    if (activeId === null) return;

    if (pendingRef.current === 'none') {
      // Same menu still open: if its options change height, follow them.
      if (contentHeight > 0) {
        const nextHeight = contentHeight + OPTIONS_GAP;
        if (
          progress.value > 0
          && Math.abs(revealHeight.value - nextHeight) >= 1
        ) {
          revealHeight.value = withTiming(nextHeight, {
            duration: PANEL_SWITCH_DURATION,
            easing: Easing.inOut(Easing.cubic),
          });
        }
      }
      return;
    }

    if (contentHeight <= 0) return;
    const nextHeight = contentHeight + OPTIONS_GAP;
    const pending = pendingRef.current;
    pendingRef.current = 'none';

    if (pending === 'open') {
      progress.value = withTiming(1, {
        duration: PANEL_OPEN_DURATION,
        easing: Easing.out(Easing.cubic),
      });
      revealHeight.value = withTiming(nextHeight, {
        duration: PANEL_OPEN_DURATION,
        easing: Easing.out(Easing.cubic),
      });
      optionsOpacity.value = withTiming(1, {
        duration: PANEL_OPEN_DURATION,
        easing: Easing.out(Easing.cubic),
      });
      return;
    }

    // Switch in place: the panel stays open and its chevron stays up. The
    // height moves straight to the new menu and the new options fade in.
    if (progress.value < 1) {
      progress.value = withTiming(1, {
        duration: PANEL_SWITCH_DURATION,
        easing: Easing.out(Easing.cubic),
      });
    }
    revealHeight.value = withTiming(nextHeight, {
      duration: PANEL_SWITCH_DURATION,
      easing: Easing.inOut(Easing.cubic),
    });
    optionsOpacity.value = withTiming(1, {
      duration: PANEL_SWITCH_DURATION,
      easing: Easing.out(Easing.cubic),
    });
  }, [activeId, contentHeight, optionsOpacity, progress, revealHeight]);

  const handleItemPress = (item: PortraitMenuItem) => {
    if (item.disabled) return;
    if (activeId === item.id) {
      onSelect(null);
      return;
    }
    onSelect(item.id);
  };

  const measureOptions = (event: LayoutChangeEvent) => {
    if (!shownId) return;
    const nextHeight = event.nativeEvent.layout.height;
    setMeasured((current) =>
      current && current.id === shownId && Math.abs(current.height - nextHeight) < 1
        ? current
        : { id: shownId, height: nextHeight },
    );
  };

  const revealStyle = useAnimatedStyle(() => ({
    height: revealHeight.value,
  }));
  const optionsStyle = useAnimatedStyle(() => ({
    opacity: optionsOpacity.value,
  }));

  return (
    <View style={styles.root}>
      <TopMenuRow testID={testID}>
        {items.map((item) => {
          const expanded = activeId === item.id;
          const palette = submenuTogglePalette(colors, expanded);
          return (
            <TopMenuButton
              key={item.id}
              label={item.label}
              icon={item.icon}
              expanded={expanded}
              selected={item.selected}
              disabled={item.disabled}
              palette={palette}
              accessibilityLabel={item.accessibilityLabel}
              controls={item.controls}
              style={item.style}
              leadingAccessory={item.leadingAccessory}
              testID={item.testID}
              titleGroupTestID={item.titleGroupTestID}
              iconTestID={item.iconTestID}
              labelTestID={item.labelTestID}
              chevronProgress={progress}
              chevronOpen={shownId === item.id}
              onPress={() => handleItemPress(item)}
            />
          );
        })}
      </TopMenuRow>
      {shownItem ? (
        <Animated.View
          style={[styles.reveal, revealStyle]}
          pointerEvents={activeId !== null ? 'auto' : 'none'}
        >
          <Animated.View style={[styles.options, optionsStyle]}>
            <View style={styles.optionsGap}>
              {/* Remount per menu, so the height is measured again even when the
                  new menu has the same height as the old one. */}
              <View key={shownId} style={styles.optionsContent} onLayout={measureOptions}>
                {shownPanel}
              </View>
            </View>
          </Animated.View>
        </Animated.View>
      ) : null}
    </View>
  );
}

/**
 * A page menu that unfolds its options in portrait and leaves them as plain
 * siblings in wide layout, so the wide menu rail can attach them to its panel.
 */
export function PortraitMenuArea({
  wide,
  items,
  activeId,
  onSelect,
  testID,
  children,
}: {
  wide: boolean;
  items: PortraitMenuItem[];
  activeId: string | null;
  onSelect: (id: string | null) => void;
  testID?: string;
  children: ReactNode;
}) {
  if (wide) return <>{children}</>;
  return (
    <PortraitMenuRow
      items={items}
      activeId={activeId}
      onSelect={onSelect}
      panel={activeId ? children : null}
      testID={testID}
    />
  );
}

const styles = StyleSheet.create({
  root: { width: '100%' },
  reveal: { width: '100%', overflow: 'hidden' },
  options: { position: 'absolute', top: 0, left: 0, right: 0 },
  optionsGap: { width: '100%', paddingTop: OPTIONS_GAP },
  optionsContent: { width: '100%', gap: SCREEN_STACK_GAP },
});

