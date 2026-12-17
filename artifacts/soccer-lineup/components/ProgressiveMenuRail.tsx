import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Feather } from '@expo/vector-icons';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { ScrollView, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { MenuPanelInsetContext } from '@/components/ExpandedMenuContent';
import { useColors } from '@/hooks/useColors';
import { TEXT_ROLE_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { MOTION_DURATION, PANEL_CLOSE_DURATION, PANEL_OPEN_DURATION } from '@/constants/motion';

const BUTTON_SIZE = 44;
const BUTTON_GAP = 6;
const RAIL_WIDTH = BUTTON_SIZE;
const PANEL_RIGHT_INSET = 8;
const OPTIONS_GAP = 12;
// Keep every option off the icon rail, so no card or field touches an icon.
const PANEL_INSET = 12;
// The bar slides out from behind its icon first. The options slide down out
// of the bar only after that move is nearly done, with their own time and
// curve, so the two moves read as two clear steps.
const PANEL_OPEN_DELAY = MOTION_DURATION * 0.85;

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
 * Keeps menu icons in a slim vertical rail. The selected bar slides out from
 * behind its icon like a drawer, with its full width, and slides back behind
 * the icon on close. The options then slide down out of the bar from below,
 * with their own time and curve, and slide back up into it before the bar
 * goes back.
 */
export function ProgressiveMenuRail({
  items,
  activeId,
  selectedId,
  onSelect,
  panel,
  testID,
  panelTestID,
  expandedWidthHint,
}: {
  items: ProgressiveMenuItem[];
  activeId: string | null;
  selectedId?: string | null;
  onSelect: (id: string | null) => void;
  panel?: ReactNode;
  testID?: string;
  panelTestID?: string;
  /** Final width of the pane that holds this rail, when the pane animates. */
  expandedWidthHint?: number;
}) {
  const colors = useColors();
  const { height: windowHeight } = useWindowDimensions();
  const [layoutWidth, setLayoutWidth] = useState(0);
  const [panelTopInWindow, setPanelTopInWindow] = useState<number | null>(null);
  const [panelContentHeight, setPanelContentHeight] = useState(0);
  const panelViewportRef = useRef<View>(null);
  const panelScrollRef = useRef<ScrollView>(null);
  // 0 hides the options, 1 shows them at their full height. A rail that mounts
  // with a menu already open starts fully open, so a layout switch does not
  // replay the opening move.
  const panelProgress = useSharedValue(activeId ? 1 : 0);
  // A switch from one open menu to another closes the open menu first, then
  // opens the new one, so both moves look like a normal close and open. 1 means
  // the bar is fully hidden behind its icon.
  const drawerHidden = useSharedValue(0);
  const switchPhase = useRef<'idle' | 'hiding' | 'opening'>('idle');
  const switchTarget = useRef<string | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const openSwitchTarget = () => {
    if (switchPhase.current !== 'hiding') return;
    const target = switchTarget.current;
    if (!target) {
      switchPhase.current = 'idle';
      return;
    }
    switchPhase.current = 'opening';
    onSelectRef.current(target);
  };
  const activeMenuOffset = useSharedValue(Math.max(0, items.findIndex((item) => item.id === activeId)) * (BUTTON_SIZE + BUTTON_GAP));
  const previousActiveId = useRef(activeId);
  const activeIndex = items.findIndex((item) => item.id === activeId);
  const activeItem = items[activeIndex];
  // Hold the open menu's content as one frozen snapshot. The panel node keeps
  // its identity, so React does not render the old content again while it
  // folds away. Clear the snapshot when the close move ends.
  const lastMenuRef = useRef<{ item: ProgressiveMenuItem; panel?: ReactNode } | null>(null);
  const [closingVisible, setClosingVisible] = useState(false);
  const shownItem = activeItem ?? (closingVisible ? lastMenuRef.current?.item ?? null : null);
  const shownPanel = activeItem ? panel : closingVisible ? lastMenuRef.current?.panel : undefined;
  const highlightedId = activeId ?? selectedId ?? null;
  // The clip follows the width the pane has now, so the bar comes out of its
  // icon with the pane and goes back into it with the pane. Nothing shows
  // beside it while it grows. The content uses the width the pane will have.
  // Without this, the text re-wraps during the open and the bar lifts as it
  // widens.
  const clipWidth = Math.max(0, layoutWidth - RAIL_WIDTH - PANEL_RIGHT_INSET);
  // Hold the width the pane reached while the bar slides back into its icon.
  // The content keeps that width, so the text does not re-wrap or squeeze on
  // the way in; the shrinking clip just covers it.
  const widthHintRef = useRef<number | undefined>(undefined);
  if (expandedWidthHint !== undefined) widthHintRef.current = expandedWidthHint;
  const expandedWidth = Math.max(
    0,
    (widthHintRef.current ?? layoutWidth) - RAIL_WIDTH - PANEL_RIGHT_INSET,
  );
  const maxPanelHeight = Math.max(
    96,
    panelTopInWindow === null ? windowHeight * 0.6 : windowHeight - panelTopInWindow - 12,
  );
  // Never ask for more height than the screen has room for below the bar.
  const visiblePanelHeight = Math.max(0, Math.min(panelContentHeight, maxPanelHeight));
  // The reveal window starts at the bar's bottom edge and ends at the panel's
  // bottom edge, so it holds the gap plus the panel.
  const panelSpan = visiblePanelHeight + OPTIONS_GAP;

  useLayoutEffect(() => {
    if (activeItem) {
      lastMenuRef.current = { item: activeItem, panel };
      setClosingVisible(false);
      return;
    }
    if (lastMenuRef.current) setClosingVisible(true);
  }, [activeItem, panel]);

  const activeIdRef = useRef(activeId);
  activeIdRef.current = activeId;
  const clearClosingContent = () => {
    // An old move can report its end after a new menu opened. Keep the snapshot
    // unless the menu is still closed, or the next close has nothing to show.
    if (activeIdRef.current !== null) return;
    lastMenuRef.current = null;
    setClosingVisible(false);
  };

  // Stop a pending switch if the rail unmounts while the bar is hidden.
  useEffect(() => () => {
    switchPhase.current = 'idle';
    switchTarget.current = null;
  }, []);

  // Each menu starts at its top, not at the scroll position of the last one.
  useEffect(() => {
    panelScrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [activeId]);

  useEffect(() => {
    if (switchPhase.current === 'opening' && activeId === switchTarget.current) {
      // Second half of a switch: the bar waits hidden behind its new icon.
      // Slide it out and drop the new options after it, like a normal open.
      switchPhase.current = 'idle';
      switchTarget.current = null;
      panelProgress.value = withDelay(
        PANEL_OPEN_DELAY,
        withTiming(1, { duration: PANEL_OPEN_DURATION, easing: Easing.out(Easing.cubic) }),
      );
      drawerHidden.value = withTiming(0, { duration: MOTION_DURATION });
      return;
    }
    if (switchPhase.current === 'hiding') {
      // The hide move opens the new menu when it ends.
      return;
    }
    if (switchPhase.current === 'opening') {
      // The target was cancelled before it opened.
      switchPhase.current = 'idle';
      switchTarget.current = null;
      drawerHidden.value = 0;
    }
    const open = !!activeItem;
    // Open: the bar slides out first, then the options drop down. The drop has
    // its own time and curve, so it reads as a separate move.
    panelProgress.value = withDelay(
      open ? PANEL_OPEN_DELAY : 0,
      withTiming(open ? 1 : 0, {
        duration: open ? PANEL_OPEN_DURATION : PANEL_CLOSE_DURATION,
        easing: open ? Easing.out(Easing.cubic) : Easing.inOut(Easing.cubic),
      }),
    );
  }, [activeId, panelProgress, drawerHidden]);

  // The close move ends when the pane is back at the rail width. Clear the
  // frozen content then, so the bar does not hold a zero-width node that is
  // open to touches.
  useEffect(() => {
    if (activeId === null && layoutWidth > 0 && layoutWidth <= RAIL_WIDTH + 0.5) {
      clearClosingContent();
    }
  }, [activeId, closingVisible, layoutWidth]);

  useLayoutEffect(() => {
    const previousId = previousActiveId.current;
    previousActiveId.current = activeId;
    const targetOffset = Math.max(0, activeIndex) * (BUTTON_SIZE + BUTTON_GAP);
    // A switch puts the hidden bar straight on its new icon before it comes
    // out, so it looks like a normal open from that icon.
    const switchReveal = switchPhase.current === 'opening';

    if (activeId === null) {
      // Keep the bar at its icon while the pane slides back. A move to zero
      // here would drag the bar up during the close.
    } else if (previousId === null || switchReveal) {
      // First open: put the bar at its icon before the first paint. A timing
      // here would start it at the top and slide it down as it appears.
      activeMenuOffset.value = targetOffset;
    } else {
      activeMenuOffset.value = withTiming(targetOffset, { duration: MOTION_DURATION });
    }
  }, [activeId, activeIndex, activeMenuOffset]);

  const activeMenuOffsetStyle = useAnimatedStyle(() => ({
    paddingTop: activeMenuOffset.value,
  }));

  // Slide the full-width bar out from behind its icon: its right end leads, and
  // its left end stays hidden by the clip until the bar is fully out. A switch
  // hides the whole bar behind the icon column before it changes content.
  const drawerSlideStyle = useAnimatedStyle(() => ({
    transform: [{
      translateX: Math.min(0, clipWidth - expandedWidth) - drawerHidden.value * expandedWidth,
    }],
  }), [clipWidth, expandedWidth]);

  const handleItemPress = (item: ProgressiveMenuItem) => {
    if (item.disabled) return;
    if (activeId === item.id) {
      if (switchPhase.current !== 'idle') return;
      onSelect(null);
      return;
    }
    if (switchPhase.current !== 'idle') return;
    if (activeId === null) {
      onSelect(item.id);
      return;
    }
    // Another menu is open. Close it the same way, then open this one.
    switchPhase.current = 'hiding';
    switchTarget.current = item.id;
    panelProgress.value = withTiming(0, {
      duration: PANEL_CLOSE_DURATION,
      easing: Easing.inOut(Easing.cubic),
    });
    drawerHidden.value = withTiming(1, { duration: MOTION_DURATION }, (finished) => {
      'worklet';
      if (finished) runOnJS(openSwitchTarget)();
    });
  };

  // The window under the bar grows down with the panel. The panel itself is
  // shifted up by the part that has not come out yet, so it slides down out of
  // the bar and back up into it, instead of stretching in place.
  const panelRevealStyle = useAnimatedStyle(() => ({
    height: panelProgress.value * panelSpan,
  }), [panelSpan]);
  const panelSlideStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: panelProgress.value * panelSpan - visiblePanelHeight }],
  }), [panelSpan, visiblePanelHeight]);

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
  const measurePanelContent = (event: LayoutChangeEvent) => {
    const nextHeight = event.nativeEvent.layout.height;
    setPanelContentHeight((current) => Math.abs(current - nextHeight) < 1 ? current : nextHeight);
  };

  return (
    <View style={styles.workspace} onLayout={measureRail} testID={testID}>
      <View style={styles.iconRail} testID={testID ? `${testID}-icons` : undefined}>
        {items.map((item) => {
          const expanded = activeId === item.id;
          const selected = highlightedId === item.id;
          const mutedSelection = selected && !expanded;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={item.accessibilityLabel ?? item.label}
              accessibilityState={{ selected, expanded, disabled: item.disabled }}
              aria-expanded={expanded}
              aria-controls={expanded ? panelTestID : undefined}
              disabled={item.disabled}
              onPress={() => handleItemPress(item)}
              style={[
                styles.iconButton,
                {
                  backgroundColor: selected ? colors.secondary : colors.card,
                  borderColor: expanded ? colors.primary : colors.border,
                  opacity: item.disabled ? 0.5 : 1,
                },
                expanded ? styles.iconButtonJoined : null,
              ]}
              testID={item.testID}
            >
              {mutedSelection ? (
                <View
                  pointerEvents="none"
                  style={[styles.selectionMarker, { backgroundColor: colors.primary }]}
                  testID={`${item.testID}-selection-mark`}
                />
              ) : null}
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

      <View style={[styles.expansionClip, { width: clipWidth }]} pointerEvents={activeItem ? 'auto' : 'none'}>
        {shownItem ? (
          <Animated.View
            style={[
              styles.expansionContent,
              { width: expandedWidth },
              activeMenuOffsetStyle,
              drawerSlideStyle,
            ]}
            testID={testID ? `${testID}-expanded-content` : undefined}
          >
            <View style={[styles.expandedTitle, { backgroundColor: colors.secondary, borderColor: colors.primary }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Collapse ${shownItem.label} options`}
                accessibilityState={{ expanded: true }}
                aria-expanded
                aria-controls={panelTestID}
                onPress={() => {
                  if (switchPhase.current !== 'idle') return;
                  onSelect(null);
                }}
                style={styles.expandedTitleButton}
                testID={`${shownItem.testID}-expanded`}
              >
                <Text
                  numberOfLines={1}
                  style={[styles.expandedTitleText, { color: colors.foreground }]}
                  testID={`${shownItem.testID}-title`}
                >
                  {shownItem.label}
                </Text>
                <Feather name="chevron-up" size={15} color={colors.foreground} />
              </Pressable>
            </View>
            <View ref={panelViewportRef} onLayout={measurePanel} style={styles.panelAnchor}>
              <Animated.View style={[styles.panelReveal, panelRevealStyle]}>
                <Animated.View style={[styles.panelSlide, panelSlideStyle]}>
                  <View
                    nativeID={panelTestID}
                    style={[styles.menuPanelViewport, { maxHeight: maxPanelHeight }]}
                    testID={panelTestID}
                  >
                    <ScrollView
                      ref={panelScrollRef}
                      style={styles.menuPanel}
                      contentContainerStyle={styles.menuPanelContent}
                      nestedScrollEnabled
                      showsVerticalScrollIndicator={false}
                    >
                      <View style={styles.menuPanelMeasure} onLayout={measurePanelContent}>
                        <MenuPanelInsetContext.Provider value>
                          {shownPanel}
                        </MenuPanelInsetContext.Provider>
                      </View>
                    </ScrollView>
                  </View>
                </Animated.View>
              </Animated.View>
            </View>
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  workspace: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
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
  // The open icon has square right corners, so the bar sits flush against it
  // with the icon's right border as the line between them.
  iconButtonJoined: {
    borderTopRightRadius: 0,
    borderBottomRightRadius: 0,
  },
  selectionMarker: {
    position: 'absolute',
    left: 3,
    top: 10,
    bottom: 10,
    width: 2,
    borderRadius: 1,
    opacity: 0.68,
  },
  warningIcon: { position: 'absolute', top: 2, right: 2 },
  expansionClip: { overflow: 'hidden', minWidth: 0 },
  expansionContent: { minWidth: 0 },
  expandedTitle: {
    height: BUTTON_SIZE,
    borderWidth: 1,
    borderLeftWidth: 0,
    borderTopLeftRadius: 0,
    borderBottomLeftRadius: 0,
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
  // The reveal starts at the bar's bottom edge. The gap to the options lives
  // inside the reveal, so the options slide out from under the bar itself and
  // still end a small gap below it.
  panelAnchor: { width: '100%', minWidth: 0 },
  panelReveal: { width: '100%', minWidth: 0, overflow: 'hidden' },
  panelSlide: { width: '100%', minWidth: 0 },
  menuPanelViewport: {
    width: '100%',
    minWidth: 0,
    flexShrink: 1,
    overflow: 'hidden',
  },
  menuPanel: { width: '100%', minWidth: 0, maxHeight: '100%' },
  menuPanelContent: { width: '100%', minWidth: 0, paddingHorizontal: PANEL_INSET },
  menuPanelMeasure: { width: '100%', minWidth: 0 },
});
