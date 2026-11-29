import React, { useEffect, useRef, useState } from 'react';
import {
  PanResponder,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { useColors } from '@/hooks/useColors';
import {
  getScoreboardSides,
  type OurScoreSide,
  type ScoreboardLabelMode,
} from '@/data/scoreboardDisplay';
import {
  DEFAULT_WEARABLE_LAYOUT,
  WATCH_LAYOUT_SECTIONS,
  getWatchButtonStyle,
  type WearableLayout,
  type WatchActionButtonId,
  type WatchActionKind,
  type WatchActionSide,
  type WatchButtonId,
  type WatchButtonShape,
  type WatchButtonSize,
  type WatchLayoutSectionId,
  type WatchScreenMode,
} from '@/data/wearableLayout';

type SelectedItem =
  | { kind: 'section'; id: WatchLayoutSectionId }
  | { kind: 'action'; id: WatchActionButtonId }
  | null;

const SHAPES: { id: WatchButtonShape; label: string }[] = [
  { id: 'rounded', label: 'Rounded' },
  { id: 'pill', label: 'Pill' },
  { id: 'square', label: 'Square' },
];

const SIZES: { id: WatchButtonSize; label: string }[] = [
  { id: 'compact', label: 'Compact' },
  { id: 'standard', label: 'Standard' },
  { id: 'large', label: 'Large' },
];

const SCREEN_MODES: { id: WatchScreenMode; label: string }[] = [
  { id: 'round', label: 'One Screen' },
  { id: 'scroll', label: 'Scrollable' },
];

const ACTION_LABELS: Record<WatchActionKind, string> = {
  goal: 'Goal',
  shot: 'Shot',
  save: 'Save',
  tackle: 'Tackle',
};

const SECTION_LABELS = Object.fromEntries(
  WATCH_LAYOUT_SECTIONS.map(({ id, label }) => [id, label]),
) as Record<WatchLayoutSectionId, string>;

function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (from < 0 || to < 0 || from >= items.length || to >= items.length || from === to) {
    return items;
  }
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

function buttonRadius(shape: WatchButtonShape) {
  if (shape === 'pill') return 999;
  if (shape === 'square') return 6;
  return 13;
}

function MoveHandle({ onMove, color }: { onMove: (direction: -1 | 1) => void; color: string }) {
  const onMoveRef = useRef(onMove);
  useEffect(() => {
    onMoveRef.current = onMove;
  }, [onMove]);
  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dy) > 8,
      onPanResponderRelease: (_event, gesture) => {
        if (Math.abs(gesture.dy) > 18) onMoveRef.current(gesture.dy > 0 ? 1 : -1);
      },
    }),
  ).current;
  return (
    <View {...responder.panHandlers} style={styles.dragHandle} accessibilityLabel="Drag to reorder">
      <Feather name="move" size={15} color={color} />
    </View>
  );
}

export function WearLayoutEditor({
  value,
  onChange,
  wideLayout = false,
  scoreboardLabelMode = 'home-away',
  ourScoreSide = 'right',
  teamAbbreviation = '',
  opponentAbbreviation = 'ERFC',
}: {
  value: WearableLayout;
  onChange: (layout: WearableLayout) => void;
  wideLayout?: boolean;
  scoreboardLabelMode?: ScoreboardLabelMode;
  ourScoreSide?: OurScoreSide;
  teamAbbreviation?: string;
  opponentAbbreviation?: string;
}) {
  const colors = useColors();
  const width = useWindowDimensions().width;
  const previewSize = Math.max(242, Math.min(290, width - 66));
  const [selected, setSelected] = useState<SelectedItem>({ kind: 'section', id: 'match' });
  const [historyVersion, setHistoryVersion] = useState(0);
  const history = useRef<WearableLayout[]>([]);
  const current = useRef(value);
  const previewSides = getScoreboardSides({
    labelMode: scoreboardLabelMode,
    ourSide: ourScoreSide,
    ourAbbreviation: teamAbbreviation,
    opponentAbbreviation,
    ourTeamSide: 'home',
    ourScore: 2,
    opponentScore: 1,
  });
  const previewSideLabel = (side: WatchActionSide) =>
    previewSides.find((item) => item.side === side)?.label ?? (side === 'us' ? 'US' : 'THEM');
  const roundActionSides: WatchActionSide[] =
    ourScoreSide === 'left' ? ['us', 'them'] : ['them', 'us'];

  useEffect(() => {
    current.current = value;
  }, [value]);

  const commit = (next: WearableLayout) => {
    history.current = [...history.current.slice(-19), current.current];
    current.current = next;
    onChange(next);
    setHistoryVersion((version) => version + 1);
  };

  const moveSection = (id: WatchLayoutSectionId, direction: -1 | 1) => {
    const index = value.sectionOrder.indexOf(id);
    const order = moveItem(value.sectionOrder, index, index + direction);
    if (order !== value.sectionOrder) commit({ ...value, sectionOrder: order });
  };

  const moveAction = (side: WatchActionSide, kind: WatchActionKind, direction: -1 | 1) => {
    const order = value.actionOrder[side];
    const index = order.indexOf(kind);
    const nextOrder = moveItem(order, index, index + direction);
    if (nextOrder !== order) {
      commit({ ...value, actionOrder: { ...value.actionOrder, [side]: nextOrder } });
    }
  };

  const moveSelected = (direction: -1 | 1) => {
    if (!selected) return;
    if (selected.kind === 'section') {
      moveSection(selected.id, direction);
      return;
    }
    const [side, kind] = selected.id.split('_') as [WatchActionSide, WatchActionKind];
    moveAction(side, kind, direction);
  };

  const selectedButtonId: WatchButtonId | null =
    selected?.kind === 'action'
      ? selected.id
      : value.screenMode === 'scroll' && selected?.kind === 'section' && selected.id === 'match'
        ? 'match_picker'
        : value.screenMode === 'scroll' && selected?.kind === 'section' && selected.id === 'clock'
          ? 'clock_toggle'
          : value.screenMode === 'scroll' && selected?.kind === 'section' && selected.id === 'button-mapping'
            ? 'button_mapping'
            : null;

  const optionalSectionIds = value.screenMode === 'round'
    ? (['sync-status'] as const)
    : (['sync-status', 'button-mapping'] as const);
  const toggleOptionalSection = (id: (typeof optionalSectionIds)[number]) => {
    const hidden = value.hiddenSections.includes(id);
    commit({
      ...value,
      hiddenSections: hidden
        ? value.hiddenSections.filter((section) => section !== id)
        : [...value.hiddenSections, id],
    });
  };

  const updateActionStyle = (patch: Partial<{ shape: WatchButtonShape; size: WatchButtonSize }>) => {
    if (!selectedButtonId) return;
    const currentStyle = getWatchButtonStyle(value, selectedButtonId);
    commit({
      ...value,
      buttonStyles: {
        ...value.buttonStyles,
        [selectedButtonId]: { ...currentStyle, ...patch },
      },
    });
  };

  const undo = () => {
    const previous = history.current.at(-1);
    if (!previous) return;
    history.current = history.current.slice(0, -1);
    current.current = previous;
    onChange(previous);
    setHistoryVersion((version) => version + 1);
  };

  const reset = () => {
    commit({
      ...DEFAULT_WEARABLE_LAYOUT,
      sectionOrder: [...DEFAULT_WEARABLE_LAYOUT.sectionOrder],
      hiddenSections: [],
      actionOrder: {
        us: [...DEFAULT_WEARABLE_LAYOUT.actionOrder.us],
        them: [...DEFAULT_WEARABLE_LAYOUT.actionOrder.them],
      },
      buttonStyles: {},
    });
    setSelected({ kind: 'section', id: 'match' });
  };

  const isSelected = (item: SelectedItem) =>
    !!selected && !!item && selected.kind === item.kind && selected.id === item.id;
  const canMoveSelected = value.screenMode === 'scroll' || selected?.kind === 'action';

  const section = (
    id: WatchLayoutSectionId,
    content: React.ReactNode,
  ) => {
    if (value.hiddenSections.includes(id)) return null;
    const active = isSelected({ kind: 'section', id });
    return (
      <View
        key={id}
        style={[
          styles.previewSection,
          { borderColor: active ? colors.primary : colors.border },
        ]}
      >
        <View style={styles.sectionHead}>
          <MoveHandle onMove={(direction) => moveSection(id, direction)} color={colors.mutedForeground} />
          <Pressable
            accessibilityRole="button"
            onPress={() => setSelected({ kind: 'section', id })}
            style={styles.sectionLabel}
          >
            <Text style={[styles.sectionName, { color: active ? colors.primary : colors.mutedForeground }]}>
              {SECTION_LABELS[id]}
            </Text>
          </Pressable>
        </View>
        {content}
      </View>
    );
  };

  const renderActionGroup = (side: WatchActionSide) => (
    <View style={styles.actionGrid}>
      {value.actionOrder[side].map((kind) => {
        const id = `${side}_${kind}` as WatchActionButtonId;
        const itemSelected = isSelected({ kind: 'action', id });
        const style = getWatchButtonStyle(value, id);
        const height = style.size === 'compact' ? 28 : style.size === 'large' ? 39 : 33;
        return (
          <View key={id} style={styles.actionCell}>
            <MoveHandle onMove={(direction) => moveAction(side, kind, direction)} color={colors.mutedForeground} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Select ${side} ${ACTION_LABELS[kind]} button`}
              onPress={() => setSelected({ kind: 'action', id })}
              style={[
                styles.eventButton,
                {
                  height,
                  borderRadius: buttonRadius(style.shape),
                  backgroundColor: itemSelected ? colors.primarySoft : colors.secondary,
                  borderColor: itemSelected ? colors.primary : colors.border,
                },
              ]}
              testID={`wear-layout-scroll-action-${id}`}
            >
              <Text numberOfLines={1} style={[styles.eventButtonText, { color: colors.foreground }]}>{ACTION_LABELS[kind]}</Text>
            </Pressable>
          </View>
        );
      })}
    </View>
  );

  const renderRoundAction = (side: WatchActionSide, kind: WatchActionKind) => {
    const id = `${side}_${kind}` as WatchActionButtonId;
    const selectedAction = isSelected({ kind: 'action', id });
    const style = getWatchButtonStyle(value, id);
    const heightRatio = style.size === 'compact' ? 0.84 : style.size === 'large' ? 1 : 0.92;
    const labelSize = style.size === 'compact' ? 8.5 : style.size === 'large' ? 11 : 9.5;
    const onLeft = side === roundActionSides[0];
    const centerInset = previewSize * 0.30;
    return (
      <View key={id} style={[styles.roundActionSlot, { height: previewSize * 0.14 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Select ${side} ${ACTION_LABELS[kind]} button`}
          onPress={() => setSelected({ kind: 'action', id })}
          style={[
            styles.roundEventButton,
            {
              height: `${heightRatio * 100}%`,
              borderRadius: buttonRadius('rounded'),
              borderColor: selectedAction ? colors.primary : colors.border,
              backgroundColor: selectedAction ? colors.primarySoft : colors.secondary,
              alignItems: onLeft ? 'flex-end' : 'flex-start',
              paddingLeft: onLeft ? 2 : centerInset,
              paddingRight: onLeft ? centerInset : 2,
            },
          ]}
          testID={`wear-layout-round-action-${id}`}
        >
          <Text numberOfLines={1} style={[styles.roundEventButtonText, { color: colors.foreground, fontSize: labelSize }]}>
            {ACTION_LABELS[kind]}
          </Text>
        </Pressable>
      </View>
    );
  };

  const renderRoundFacePreview = () => (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Select match for ${previewSideLabel(roundActionSides[0])}`}
        onPress={() => setSelected({ kind: 'section', id: 'match-controls' })}
        style={[
          styles.roundSubButton,
          {
            backgroundColor: colors.secondary,
            borderColor: isSelected({ kind: 'section', id: 'match-controls' }) ? colors.primary : colors.border,
          },
        ]}
        testID="wear-layout-round-sub"
      >
        <Text numberOfLines={1} style={[styles.roundMatchText, { color: colors.secondaryForeground }]}>Sub</Text>
      </Pressable>
      <View style={styles.roundTeamSelectors} testID="wear-layout-round-match">
        {roundActionSides.map((side) => (
          <Pressable
            key={side}
            accessibilityRole="button"
            accessibilityLabel={`Choose match from ${previewSideLabel(side)} label`}
            onPress={() => setSelected({ kind: 'section', id: 'match' })}
            style={styles.roundTeamSelector}
          >
            <Text numberOfLines={1} style={[styles.roundSideName, { color: colors.primary }]}>
              {previewSideLabel(side)} ▾
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.roundActionColumns}>
        {roundActionSides.map((side) => (
          <View
            key={side}
            style={[
              styles.roundActionColumn,
              side === roundActionSides[0] ? styles.roundActionColumnLeft : styles.roundActionColumnRight,
            ]}
          >
            {value.actionOrder[side].map((kind) => renderRoundAction(side, kind))}
          </View>
        ))}
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => setSelected({ kind: 'section', id: 'scoreboard' })}
        style={[
          styles.roundScoreboard,
          {
            backgroundColor: colors.background,
            borderColor: isSelected({ kind: 'section', id: 'scoreboard' }) ? colors.primary : colors.primarySoft,
          },
        ]}
        testID="wear-layout-round-scoreboard"
      >
        <View style={styles.roundClock} testID="wear-layout-round-clock-control">
          <Text style={[styles.roundClockIcon, { color: colors.mutedForeground }]}>
            ■
          </Text>
          <Text style={[styles.roundClockText, { color: colors.primary }]}>18:42</Text>
          <Text style={[styles.roundPeriod, { color: colors.mutedForeground }]}>1ST HALF · RUNNING</Text>
          <View style={styles.roundScoreRow}>
            <Text style={[styles.roundScore, { color: colors.foreground }]}>{previewSides[0]?.score ?? 1}</Text>
            <Text style={[styles.roundScoreSeparator, { color: colors.primary }]}>:</Text>
            <Text style={[styles.roundScore, { color: colors.foreground }]}>{previewSides[1]?.score ?? 2}</Text>
          </View>
          {!value.hiddenSections.includes('sync-status') ? (
            <Text style={[styles.roundSyncStatus, { color: colors.mutedForeground }]}>2 EVENTS WAITING TO SYNC</Text>
          ) : null}
        </View>
      </Pressable>
      <View style={styles.roundQuickActions}>
        <Pressable
          accessibilityRole="button"
          onPress={() => setSelected({ kind: 'section', id: 'quick-actions' })}
          style={[styles.roundQuickButton, styles.roundQuickPass, { backgroundColor: colors.secondary, borderColor: isSelected({ kind: 'section', id: 'quick-actions' }) ? colors.primary : colors.border }]}
        >
          <Text style={[styles.roundEventButtonText, { color: colors.foreground }]}>Pass</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => setSelected({ kind: 'section', id: 'quick-actions' })}
          style={[styles.roundQuickButton, styles.roundQuickFoul, { backgroundColor: colors.secondary, borderColor: isSelected({ kind: 'section', id: 'quick-actions' }) ? colors.primary : colors.border }]}
        >
          <Text style={[styles.roundEventButtonText, { color: colors.foreground }]}>Foul</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => setSelected({ kind: 'section', id: 'quick-actions' })}
          style={[styles.roundQuickButton, styles.roundQuickInterception, { backgroundColor: colors.secondary, borderColor: isSelected({ kind: 'section', id: 'quick-actions' }) ? colors.primary : colors.border }]}
        >
          <Text style={[styles.roundEventButtonText, { color: colors.foreground }]}>Int</Text>
        </Pressable>
      </View>
    </>
  );

  const contentBySection: Record<WatchLayoutSectionId, React.ReactNode> = {
    match: (
      <View style={styles.previewMatch}>
        <Text style={[styles.miniLabel, { color: colors.primary }]}>PITCH CONTROL · MATCH</Text>
        <Text style={[styles.matchButton, { color: colors.secondaryForeground, backgroundColor: colors.secondary }]}>Riverside · 10/26 ⌄</Text>
      </View>
    ),
    scoreboard: (
      <View style={styles.scoreboard}>
        <Text style={[styles.teamNames, { color: colors.mutedForeground }]}>AYSO 14U Simon　　　 Riverside</Text>
        <Text style={[styles.scoreText, { color: colors.foreground }]}>2 <Text style={[styles.scoreMuted, { color: colors.primary }]}>:</Text> 1</Text>
      </View>
    ),
    clock: (
      <View style={styles.clockBlock}>
        <Text style={[styles.clockText, { color: colors.primary }]}>18:42</Text>
        <Text style={[styles.clockPeriod, { color: colors.mutedForeground }]}>1st Half · Clock running</Text>
      </View>
    ),
    'match-controls': (
      <View style={styles.utilityActions}>
        <Text style={[styles.clockButton, { color: colors.secondaryForeground, backgroundColor: colors.secondary }]}>↔ Sub</Text>
        <Text style={[styles.clockButton, { color: colors.secondaryForeground, backgroundColor: colors.secondary }]}>■ Stop</Text>
      </View>
    ),
    'us-actions': (
      <View style={styles.eventBlock}>
        <Text style={[styles.sideLabel, { color: colors.mutedForeground }]}>US</Text>
        {renderActionGroup('us')}
      </View>
    ),
    'them-actions': (
      <View style={styles.eventBlock}>
        <Text style={[styles.sideLabel, { color: colors.mutedForeground }]}>THEM</Text>
        {renderActionGroup('them')}
      </View>
    ),
    'quick-actions': (
      <View style={styles.eventBlock}>
        <View style={styles.utilityActions}>
          <Text style={[styles.clockButton, { color: colors.secondaryForeground, backgroundColor: colors.secondary }]}>Key Pass</Text>
          <Text style={[styles.clockButton, { color: colors.secondaryForeground, backgroundColor: colors.secondary }]}>Foul</Text>
          <Text style={[styles.clockButton, { color: colors.secondaryForeground, backgroundColor: colors.secondary }]}>Interception</Text>
        </View>
      </View>
    ),
    'sync-status': (
      <Text style={[styles.syncStatus, { color: colors.mutedForeground }]}>2 events waiting to sync</Text>
    ),
    'button-mapping': (
      <Text style={[styles.mappingButton, { color: colors.secondaryForeground, backgroundColor: colors.secondary, borderColor: colors.border }]}>Map watch buttons</Text>
    ),
  };

  const visibleSections = value.sectionOrder.filter((id) => !value.hiddenSections.includes(id));
  const selectedButtonStyle = selectedButtonId
    ? getWatchButtonStyle(value, selectedButtonId)
    : null;
  const showOrderControls = !!selected &&
    (value.screenMode === 'scroll' || selected.kind === 'action');
  const selectedName = !selected
    ? 'Choose an element'
    : selected.kind === 'section'
      ? SECTION_LABELS[selected.id]
      : `${selected.id.startsWith('us_') ? 'Us' : 'Them'} · ${ACTION_LABELS[selected.id.split('_')[1] as WatchActionKind]}`;

  return (
    <View style={styles.container}>
      <Text style={[styles.intro, { color: colors.mutedForeground }]}>
        {value.screenMode === 'round'
          ? 'One Screen keeps its layout fixed. Reorder event buttons, change their size, or hide sync status.'
          : 'Tap an item to edit it. Drag its handle or use the arrows to move it. Changes sync to the paired watch.'}
      </Text>

      <View style={[styles.screenModePanel, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.modeTitle, { color: colors.foreground }]}>Watch Screen</Text>
        <View style={styles.screenModeChoices}>
          {SCREEN_MODES.map((mode) => {
            const active = value.screenMode === mode.id;
            return (
              <Pressable
                key={mode.id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => commit({ ...value, screenMode: mode.id })}
                style={[
                  styles.screenModeChoice,
                  {
                    backgroundColor: active ? colors.primary : colors.secondary,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
                testID={`wear-layout-mode-${mode.id}`}
              >
                <Text style={[styles.screenModeChoiceText, { color: active ? colors.primaryForeground : colors.foreground }]}>
                  {mode.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {value.screenMode === 'round' ? (
          <Text style={[styles.modeHint, { color: colors.mutedForeground }]}>
            Scrollable mode lets you reorder sections and customize button shapes.
          </Text>
        ) : null}
      </View>

      <View style={styles.previewWrap}>
        <View
          style={[
            styles.watchFace,
            value.screenMode === 'round' ? styles.roundFace : null,
            {
              width: previewSize,
              height: previewSize,
              backgroundColor: colors.background,
              borderColor: colors.border,
            },
          ]}
          testID={value.screenMode === 'round' ? 'wear-layout-round-preview' : 'wear-layout-scroll-preview'}
        >
          {value.screenMode === 'round' ? (
            renderRoundFacePreview()
          ) : (
            <ScrollView
              style={styles.watchScroll}
              contentContainerStyle={styles.watchContent}
              showsVerticalScrollIndicator={false}
            >
              {visibleSections.map((id) => section(id, contentBySection[id]))}
            </ScrollView>
          )}
        </View>
      </View>

      <View style={[styles.editorPanel, { backgroundColor: colors.background, borderColor: colors.border }]}>
        <View style={styles.panelHeader}>
          <View style={styles.panelTitleBlock}>
            <Text style={[styles.panelEyebrow, { color: colors.primary }]}>SELECTED ELEMENT</Text>
            <Text numberOfLines={1} style={[styles.panelTitle, { color: colors.foreground }]}>
              {selectedName}
            </Text>
          </View>
          <View style={styles.historyButtons}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Undo last layout change"
              disabled={historyVersion === 0 || history.current.length === 0}
              onPress={undo}
              style={[styles.iconButton, { borderColor: colors.border, opacity: history.current.length ? 1 : 0.45 }]}
            >
              <Feather name="rotate-ccw" size={15} color={colors.foreground} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={reset}
              style={[styles.iconButton, { borderColor: colors.border }]}
            >
              <Feather name="refresh-ccw" size={15} color={colors.foreground} />
            </Pressable>
          </View>
        </View>

        {showOrderControls ? (
          <View style={styles.moveRow} testID="wear-layout-order-controls">
            <Text style={[styles.optionLabel, { color: colors.mutedForeground }]}>
              {value.screenMode === 'round' ? 'Event order' : 'Position'}
            </Text>
            <View style={styles.moveActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Move earlier"
                disabled={!canMoveSelected}
                onPress={() => moveSelected(-1)}
                style={[styles.moveButton, { backgroundColor: colors.secondary, borderColor: colors.border, opacity: canMoveSelected ? 1 : 0.45 }]}
              >
                <Feather name="arrow-up" size={15} color={colors.foreground} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Move later"
                disabled={!canMoveSelected}
                onPress={() => moveSelected(1)}
                style={[styles.moveButton, { backgroundColor: colors.secondary, borderColor: colors.border, opacity: canMoveSelected ? 1 : 0.45 }]}
              >
                <Feather name="arrow-down" size={15} color={colors.foreground} />
              </Pressable>
            </View>
          </View>
        ) : value.screenMode === 'round' && selected?.kind === 'section' ? (
          <Text style={[styles.fixedLayoutHint, { color: colors.mutedForeground }]} testID="wear-layout-fixed-element-hint">
            This part stays in a fixed position in One Screen mode.
          </Text>
        ) : null}

        {selectedButtonStyle ? (
          <>
            {value.screenMode === 'scroll' ? (
              <>
                <View style={[styles.optionRow, wideLayout && styles.optionRowWide]}>
                  <Text
                    style={[styles.optionLabel, wideLayout && styles.optionLabelWide, { color: colors.mutedForeground }]}
                    testID="wear-layout-button-shape-label"
                  >
                    Button shape
                  </Text>
                  <View style={[styles.choiceRow, wideLayout && styles.choiceRowWide]} testID="wear-layout-button-shape-options">
                  {SHAPES.map((shape) => {
                    const active = selectedButtonStyle.shape === shape.id;
                    return (
                      <Pressable
                        key={shape.id}
                        accessibilityRole="button"
                        onPress={() => updateActionStyle({ shape: shape.id })}
                        testID={`wear-layout-shape-${shape.id}`}
                        style={[
                          styles.choice,
                          {
                            backgroundColor: active ? colors.primary : colors.secondary,
                            borderColor: active ? colors.primary : colors.border,
                            borderRadius: shape.id === 'pill' ? 99 : shape.id === 'square' ? 6 : 12,
                          },
                        ]}
                      >
                        <Text style={[styles.choiceText, { color: active ? colors.primaryForeground : colors.foreground }]}>
                          {shape.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                  </View>
                </View>
              </>
            ) : null}
            <View style={[styles.optionRow, wideLayout && styles.optionRowWide]}>
              <Text
                style={[styles.optionLabel, wideLayout && styles.optionLabelWide, { color: colors.mutedForeground }]}
                testID="wear-layout-button-size-label"
              >
                Button size
              </Text>
              <View style={[styles.choiceRow, wideLayout && styles.choiceRowWide]} testID="wear-layout-button-size-options">
              {SIZES.map((size) => {
                const active = selectedButtonStyle.size === size.id;
                return (
                  <Pressable
                    key={size.id}
                    accessibilityRole="button"
                    onPress={() => updateActionStyle({ size: size.id })}
                      testID={`wear-layout-button-size-${size.id}`}
                    style={[
                      styles.choice,
                      {
                        backgroundColor: active ? colors.primary : colors.secondary,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text style={[styles.choiceText, { color: active ? colors.primaryForeground : colors.foreground }]}>
                      {size.label}
                    </Text>
                  </Pressable>
                );
              })}
              </View>
            </View>
          </>
        ) : null}
      </View>

      <View style={[
        styles.optionalPanel,
        wideLayout && styles.optionalPanelWide,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]} testID="wear-layout-optional-controls">
        <Text
          style={[styles.optionLabel, wideLayout && styles.optionLabelWide, { color: colors.foreground }]}
          testID="wear-layout-optional-title"
        >
          {value.screenMode === 'round' ? 'One Screen options' : 'Scrollable options'}
        </Text>
        <View style={[styles.optionalRows, wideLayout && styles.optionalRowsWide]}>
          {optionalSectionIds.map((id) => {
            const hidden = value.hiddenSections.includes(id);
            return (
              <Pressable
                key={id}
                testID={`wear-layout-optional-${id}`}
                accessibilityRole="button"
                accessibilityState={{ selected: !hidden }}
                onPress={() => toggleOptionalSection(id)}
                style={[styles.optionalRow, wideLayout && styles.optionalRowWide]}
              >
                <Text style={[styles.optionalText, { color: colors.foreground }]}>{SECTION_LABELS[id]}</Text>
                <Feather name={hidden ? 'square' : 'check-square'} size={18} color={colors.primary} />
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 6 },
  intro: { fontSize: 12, lineHeight: 17 },
  screenModePanel: { borderWidth: 1, borderRadius: 14, padding: 10, gap: 7 },
  modeTitle: { fontSize: 13, fontWeight: '800' },
  screenModeChoices: { flexDirection: 'row', gap: 7 },
  screenModeChoice: { flex: 1, minHeight: 34, borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  screenModeChoiceText: { fontSize: 11, fontWeight: '700' },
  modeHint: { fontSize: 10, lineHeight: 14 },
  previewWrap: { alignItems: 'center', paddingVertical: 2 },
  watchFace: {
    borderWidth: 7,
    borderRadius: 999,
    overflow: 'hidden',
    padding: 10,
  },
  roundFace: { padding: 0, justifyContent: 'flex-start', overflow: 'hidden' },
  watchScroll: { flex: 1, borderRadius: 999 },
  watchContent: { paddingHorizontal: 13, paddingVertical: 17, gap: 4 },
  roundSubButton: {
    position: 'absolute',
    zIndex: 5,
    top: '6%',
    left: '31%',
    width: '38%',
    height: '10%',
    borderWidth: 1,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundMatchText: { fontSize: 10, fontWeight: '800', textAlign: 'center' },
  roundTeamSelectors: {
    position: 'absolute',
    zIndex: 2,
    top: '14%',
    left: 0,
    width: '100%',
    height: '8%',
    flexDirection: 'row',
  },
  roundTeamSelector: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  roundSideName: { fontSize: 8, fontWeight: '800', letterSpacing: 0.4 },
  roundActionColumns: {
    position: 'absolute',
    zIndex: 1,
    top: '22%',
    left: 0,
    width: '100%',
    height: '59%',
  },
  roundActionColumn: { position: 'absolute', top: 0, width: '55%', gap: 1 },
  roundActionColumnLeft: { left: '-7%' },
  roundActionColumnRight: { left: '52%' },
  roundActionSlot: { width: '100%', alignItems: 'center', justifyContent: 'center' },
  roundEventButton: {
    width: '100%',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  roundEventButtonText: { fontSize: 7, fontWeight: '700' },
  roundScoreboard: {
    position: 'absolute',
    zIndex: 3,
    top: '24%',
    left: '24%',
    width: '52%',
    height: '52%',
    borderWidth: 1,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
  },
  roundClock: { alignItems: 'center', justifyContent: 'center' },
  roundClockIcon: { fontSize: 5, lineHeight: 7 },
  roundClockText: { fontSize: 32, fontWeight: '800', lineHeight: 36 },
  roundPeriod: { fontSize: 7, fontWeight: '700', textAlign: 'center' },
  roundScoreRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  roundScore: { fontSize: 18, fontWeight: '800', lineHeight: 22 },
  roundScoreSeparator: { fontSize: 14, fontWeight: '800' },
  roundQuickActions: {
    position: 'absolute',
    zIndex: 5,
    top: '82%',
    left: 0,
    width: '100%',
    height: '31%',
  },
  roundQuickButton: {
    position: 'absolute',
    height: '100%',
    borderWidth: 1,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  roundQuickPass: {
    left: '-9%',
    width: '44%',
    borderTopLeftRadius: 3,
    borderTopRightRadius: 13,
    borderBottomRightRadius: 13,
    borderBottomLeftRadius: 8,
  },
  roundQuickFoul: { left: '39%', width: '22%', height: '68%' },
  roundQuickInterception: {
    left: '65%',
    width: '44%',
    borderTopLeftRadius: 13,
    borderTopRightRadius: 3,
    borderBottomRightRadius: 8,
    borderBottomLeftRadius: 13,
  },
  roundSyncStatus: { textAlign: 'center', fontSize: 5, fontWeight: '700', letterSpacing: 0.2 },
  previewSection: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 7,
    paddingVertical: 5,
    marginBottom: 3,
  },
  sectionHead: { flexDirection: 'row', alignItems: 'center', minHeight: 18 },
  dragHandle: { width: 25, height: 23, alignItems: 'center', justifyContent: 'center' },
  sectionLabel: { flex: 1, paddingVertical: 2 },
  sectionName: { fontSize: 8, fontWeight: '800', letterSpacing: 0.8 },
  previewMatch: { gap: 3, paddingHorizontal: 1 },
  miniLabel: { fontSize: 8, fontWeight: '800', textAlign: 'center' },
  matchButton: {
    fontSize: 9,
    fontWeight: '700',
    textAlign: 'center',
    borderRadius: 10,
    paddingVertical: 5,
  },
  scoreboard: { alignItems: 'center', paddingVertical: 2 },
  teamNames: { fontSize: 7, fontWeight: '700', textAlign: 'center' },
  scoreText: { fontSize: 20, fontWeight: '800' },
  scoreMuted: { fontSize: 15 },
  clockBlock: { alignItems: 'center', gap: 2 },
  clockText: { fontSize: 16, fontWeight: '800' },
  clockPeriod: { fontSize: 8 },
  clockButton: {
    overflow: 'hidden',
    fontSize: 9,
    fontWeight: '700',
    textAlign: 'center',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 2,
  },
   utilityActions: { flexDirection: 'row', gap: 4, justifyContent: 'center' },
  eventBlock: { gap: 4 },
  sideLabel: { fontSize: 9, fontWeight: '800' },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, justifyContent: 'center' },
  actionCell: { flexDirection: 'row', alignItems: 'center', gap: 1 },
  eventButton: {
    minWidth: 49,
    paddingHorizontal: 7,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  eventButtonText: { fontSize: 8, fontWeight: '700' },
  syncStatus: { fontSize: 8, textAlign: 'center', paddingVertical: 3 },
  mappingButton: {
    borderWidth: 1,
    borderRadius: 12,
    textAlign: 'center',
    fontSize: 8,
    fontWeight: '700',
    paddingVertical: 5,
  },
  editorPanel: { borderWidth: 1, borderRadius: 16, padding: 12, gap: 10 },
  panelHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  panelTitleBlock: { flex: 1, gap: 2 },
  panelEyebrow: { fontSize: 9, fontWeight: '800', letterSpacing: 0.9 },
  panelTitle: { fontSize: 15, fontWeight: '800' },
  historyButtons: { flexDirection: 'row', gap: 6 },
  iconButton: {
    height: 32,
    width: 32,
    borderWidth: 1,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moveRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  fixedLayoutHint: { fontSize: 11, lineHeight: 16 },
  moveActions: { flexDirection: 'row', gap: 8 },
  moveButton: {
    height: 34,
    width: 46,
    borderWidth: 1,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionLabel: { fontSize: 12, fontWeight: '700', marginTop: 1 },
  optionRow: { gap: 5 },
  optionRowWide: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  optionLabelWide: { width: 160, flexShrink: 0 },
  choiceRow: { flexDirection: 'row', gap: 6 },
  choiceRowWide: { flex: 1, minWidth: 0 },
  choice: { flex: 1, minHeight: 34, alignItems: 'center', justifyContent: 'center', borderWidth: 1, paddingHorizontal: 3 },
  choiceText: { fontSize: 10, fontWeight: '700' },
  optionalPanel: { borderWidth: 1, borderRadius: 15, padding: 12, gap: 5 },
  optionalPanelWide: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  optionalRows: { gap: 5 },
  optionalRowsWide: { flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  optionalRow: { minHeight: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  optionalRowWide: { flexBasis: '48%', flexGrow: 1, minWidth: 0, gap: 8 },
  optionalText: { fontSize: 12, fontWeight: '600' },
});
