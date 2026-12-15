import { Feather } from '@expo/vector-icons';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { submenuChoicePalette, submenuTogglePalette } from '@/components/submenuChoicePalette';
import { PANEL_CLOSE_DURATION, PANEL_OPEN_DURATION, PANEL_SWITCH_DURATION } from '@/constants/motion';
import { TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { getInterfaceScaleFactor } from '@/constants/uiPreferences';
import { usePitchColors } from '@/hooks/usePitchColors';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import { useSquadInterfaceScale } from '@/store/SquadContext';

// The space between the section header and its options. It grows and folds
// with the content, so no empty gap stays behind when the section is closed.
const OPTIONS_GAP = 6;

export interface EventChoiceOption {
  id: string;
  label: string;
  hint?: string;
}

interface EventChoiceMenuProps {
  id: string;
  label: string;
  value: string | null;
  options: readonly EventChoiceOption[];
  expanded: boolean;
  onToggle: (id: string) => void;
  onSelect?: (id: string) => void;
  optional?: boolean;
  placeholder?: string;
  testIDPrefix?: string;
  children?: ReactNode;
}

export function EventChoiceMenu({
  id,
  label,
  value,
  options,
  expanded,
  onToggle,
  onSelect,
  optional = false,
  placeholder = 'Choose',
  testIDPrefix = `event-choice-${id}`,
  children,
}: EventChoiceMenuProps) {
  const colors = usePitchColors();
  const compactCardStyle = useCompactCardStyle();
  const interfaceScale = getInterfaceScaleFactor(useSquadInterfaceScale());
  const optionsGap = Math.round(OPTIONS_GAP * interfaceScale * 100) / 100;
  const selectedLabel = options.find((option) => option.id === value)?.label ?? placeholder;
  const sectionPalette = submenuTogglePalette(colors, expanded);

  // 0 holds the options folded up, 1 shows the chevron turned up.
  const progress = useSharedValue(expanded ? 1 : 0);
  const revealHeight = useSharedValue(0);
  const optionsOpacity = useSharedValue(expanded ? 1 : 0);
  // Keep the open options as one frozen snapshot while they fold up. The node
  // keeps its identity, so React does not empty it during the close.
  const lastBodyRef = useRef<ReactNode>(null);
  const [closingVisible, setClosingVisible] = useState(false);
  const [measuredHeight, setMeasuredHeight] = useState<number | null>(null);
  const expandedRef = useRef(expanded);
  expandedRef.current = expanded;
  const previousExpandedRef = useRef(false);
  const pendingRef = useRef<'none' | 'open'>('none');

  const body = children ? (
    <View style={styles.customContent}>{children}</View>
  ) : (
    <View style={styles.options}>
      {options.map((option) => {
        const selected = option.id === value;
        const palette = submenuChoicePalette(colors, selected);
        return (
          <Pressable
            key={option.id}
            accessibilityRole="button"
            accessibilityHint={option.hint}
            accessibilityState={{ selected }}
            aria-pressed={selected}
            accessibilityLabel={option.label}
            onPress={() => onSelect?.(option.id)}
            style={[
              styles.option,
              { flexBasis: options.length <= 2 ? '47%' : '31%' },
              { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
            ]}
            testID={`${testIDPrefix}-option-${option.id}`}
          >
            <Text style={[styles.optionText, { color: palette.textColor }]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
  const shownBody = expanded ? body : closingVisible ? lastBodyRef.current : null;
  const contentHeight = measuredHeight ?? 0;

  useLayoutEffect(() => {
    if (expanded) {
      lastBodyRef.current = body;
      setClosingVisible(false);
      return;
    }
    if (lastBodyRef.current) setClosingVisible(true);
  }, [expanded, body]);

  const clearClosing = () => {
    // A new menu may open before an old close move reports its end.
    if (expandedRef.current) return;
    lastBodyRef.current = null;
    setClosingVisible(false);
    setMeasuredHeight(null);
  };

  useEffect(() => {
    const previous = previousExpandedRef.current;

    if (expanded !== previous) {
      previousExpandedRef.current = expanded;
      if (!expanded) {
        pendingRef.current = 'none';
        if (previous === false) return;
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
      pendingRef.current = 'open';
      optionsOpacity.value = 0;
    }

    if (!expanded) return;

    if (pendingRef.current === 'none') {
      // Same section still open: if its options change height, follow them.
      if (contentHeight > 0) {
        const nextHeight = contentHeight + optionsGap;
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
    const nextHeight = contentHeight + optionsGap;
    pendingRef.current = 'none';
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
  }, [expanded, contentHeight, optionsGap, optionsOpacity, progress, revealHeight]);

  const measureBody = (event: LayoutChangeEvent) => {
    const nextHeight = event.nativeEvent.layout.height;
    setMeasuredHeight((current) =>
      current !== null && Math.abs(current - nextHeight) < 1 ? current : nextHeight,
    );
  };

  const revealStyle = useAnimatedStyle(() => ({
    height: revealHeight.value,
  }));
  const optionsStyle = useAnimatedStyle(() => ({
    opacity: optionsOpacity.value,
  }));
  const chevronStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${progress.value * 180}deg` }],
  }));

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={compactCardStyle(styles.controls)}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${expanded ? 'Close' : 'Change'} ${label.toLowerCase()}`}
          accessibilityState={{ expanded }}
          aria-expanded={expanded}
          onPress={() => onToggle(id)}
          style={[styles.sectionHeader, { backgroundColor: sectionPalette.backgroundColor, borderColor: sectionPalette.borderColor }]}
          testID={`${testIDPrefix}-toggle`}
        >
          <Text style={[styles.sectionTitle, { color: colors.foreground }]} numberOfLines={1}>
            {titleCaseHeader(label)}{optional ? <Text style={{ color: colors.mutedForeground }}> · Optional</Text> : null}
          </Text>
          <Text numberOfLines={1} style={[styles.sectionSummary, { color: colors.mutedForeground }]}>{selectedLabel}</Text>
          <Animated.View style={[styles.chevron, chevronStyle]}>
            <Feather name="chevron-down" size={16} color={sectionPalette.chevronColor} />
          </Animated.View>
        </Pressable>
        {shownBody ? (
          <Animated.View
            style={[styles.reveal, revealStyle]}
            pointerEvents={expanded ? 'auto' : 'none'}
          >
            <Animated.View style={[styles.optionsLayer, optionsStyle]}>
              <View style={[styles.bodyGap, { paddingTop: optionsGap }]}>
                <View style={styles.bodyContent} onLayout={measureBody}>
                  {shownBody}
                </View>
              </View>
            </Animated.View>
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 13, overflow: 'hidden', marginBottom: 6 },
  controls: { paddingHorizontal: 12, paddingVertical: 10 },
  sectionHeader: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderRadius: 10,
  },
  sectionTitle: { flexShrink: 0, fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  sectionSummary: { flex: 1, textAlign: 'right', fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  chevron: { width: 16, alignItems: 'center', justifyContent: 'center' },
  reveal: { width: '100%', overflow: 'hidden' },
  // Keep the options at their natural height while the clip is folded, even
  // when Android measures the zero-height parent first.
  optionsLayer: { position: 'absolute', top: 0, left: 0, right: 0 },
  bodyGap: { width: '100%' },
  bodyContent: { width: '100%' },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  customContent: { gap: 6 },
  option: {
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  optionText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold, textAlign: 'center' },
});
