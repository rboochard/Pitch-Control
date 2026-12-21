import React, { useMemo, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { Modal, PanResponder, StyleSheet, View, useWindowDimensions } from 'react-native';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { PitchMarkings, PITCH_ASPECT_RATIO } from '@/components/PitchMarkings';
import { usePitchColors } from '@/hooks/usePitchColors';
import { useColors } from '@/hooks/useColors';
import { useSquad } from '@/store/SquadContext';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { MODAL_SCRIM_COLOR } from '@/constants/colors';
import type { DefenseBlockKey, Formation, FormationSlot } from '@/data/squad';
import { getFormationSlotCoordinates, toLegacyCustomScreenPoint } from '@/data/formationLayout';
import { getPhasePositions } from '@/data/phases';
import { positionLabel } from '@/data/recommendations';

const PHASE_OPTIONS: { id: 'attack' | DefenseBlockKey; label: string }[] = [
  { id: 'attack', label: 'Attack' },
  { id: 'mid-block', label: 'Mid block' },
  { id: 'low-block', label: 'Low block' },
  { id: 'high-press', label: 'High press' },
];

function clamp(value: number) {
  return Math.max(14, Math.min(86, value));
}

// Keep a saved x point inside the pitch by the same margin as its marker box.
// Then the editor box and the lineup pitch show the same spot.
function clampXToPitch(xPercent: number, pitchWidth: number, markerWidth: number) {
  const half = markerWidth / 2;
  const minLeft = half + 2;
  const maxLeft = pitchWidth - half - 2;
  if (maxLeft <= minLeft || pitchWidth <= 0) return 50;
  const minX = (minLeft / pitchWidth) * 100;
  const maxX = (maxLeft / pitchWidth) * 100;
  return Math.max(minX, Math.min(maxX, xPercent));
}

function makeDraft(source: Formation, pitchWidth: number, markerWidth: number): Formation {
  const coordinates = new Map(getFormationSlotCoordinates(source).map(({ slot, longitudinal, lateral }) => [
    slot.id,
    toLegacyCustomScreenPoint({ longitudinal, lateral }),
  ]));
  const rows = source.rows.map((row, rowIndex) => ({
    ...row,
    slots: row.slots.map((slot, slotIndex) => ({
      ...slot,
      x: clampXToPitch(
        typeof slot.x === 'number'
          ? slot.x
          : coordinates.get(slot.id)?.left ?? ((slotIndex + 1) / (row.slots.length + 1)) * 100,
        pitchWidth,
        markerWidth,
      ),
      y: typeof slot.y === 'number'
        ? slot.y
        : coordinates.get(slot.id)?.top ?? 90 - ((rowIndex + 0.5) / source.rows.length) * 80,
    })),
  }));
  return {
    ...source,
    id: `custom-draft-${source.id}`,
    name: `${source.name} Custom`,
    custom: true,
    sourceFormationId: source.id,
    rows,
  };
}

const MARKER_HEIGHT = 36;
const MARKER_COMPACT_HEIGHT = 24;

// Keep a marker box fully inside the pitch, so its text and border do not get clipped at the touchline.
function clampBoxLeft(xPercent: number, pitchWidth: number, boxWidth: number) {
  const half = boxWidth / 2;
  const minLeft = half + 2;
  const maxLeft = pitchWidth - half - 2;
  if (maxLeft <= minLeft) return pitchWidth / 2;
  return Math.min(Math.max((xPercent / 100) * pitchWidth, minLeft), maxLeft);
}

function DraggableSlot({
  slot,
  name,
  selected,
  compact,
  compactWidth,
  screenY,
  width,
  markerWidth,
  keeperAtTop,
  onSelect,
  onMove,
}: {
  slot: FormationSlot;
  name: string;
  selected: boolean;
  compact: boolean;
  compactWidth: number;
  screenY: number;
  width: number;
  markerWidth: number;
  keeperAtTop: boolean;
  onSelect: () => void;
  onMove: (x: number, y: number) => void;
}) {
  const boxWidth = compact ? compactWidth : markerWidth;
  const colors = usePitchColors();
  const start = React.useRef({ x: slot.x ?? 50, y: slot.y ?? 50 });
  const slotRef = React.useRef(slot);
  const onMoveRef = React.useRef(onMove);
  const onSelectRef = React.useRef(onSelect);
  slotRef.current = slot;
  onMoveRef.current = onMove;
  onSelectRef.current = onSelect;
  const panResponder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dx) + Math.abs(gesture.dy) > 3,
    onPanResponderGrant: () => {
      start.current = { x: slotRef.current.x ?? 50, y: slotRef.current.y ?? 50 };
      onSelectRef.current();
    },
    onPanResponderMove: (_event, gesture) => {
      onMoveRef.current(
        clampXToPitch(start.current.x + (gesture.dx / Math.max(width, 1)) * 100, width, markerWidth),
        clamp(start.current.y + (gesture.dy / Math.max(width / PITCH_ASPECT_RATIO, 1)) * 100 * (keeperAtTop ? -1 : 1)),
      );
    },
  }), [keeperAtTop, markerWidth, width]);

  return (
    <View
      {...panResponder.panHandlers}
      accessibilityRole="button"
      accessibilityLabel={`${name}, drag to move, tap to edit`}
      accessibilityState={{ selected }}
      testID={`formation-editor-marker-${slot.id}`}
      style={[
        styles.marker,
        {
          left: clampBoxLeft(slot.x ?? 50, width, boxWidth),
          top: `${screenY}%`,
          width: boxWidth,
          marginLeft: -boxWidth / 2,
          minHeight: compact ? MARKER_COMPACT_HEIGHT : MARKER_HEIGHT,
          marginTop: -(compact ? MARKER_COMPACT_HEIGHT : MARKER_HEIGHT) / 2,
          paddingHorizontal: compact ? 2 : 0,
          paddingVertical: compact ? 1 : 2,
          zIndex: selected ? 4 : 2,
          backgroundColor: selected ? colors.primary : colors.secondary,
          borderColor: selected ? colors.primaryForeground : colors.pitchLine,
        },
      ]}
    >
      {compact ? (
        <Text numberOfLines={1} style={[styles.markerCodeCompact, { color: selected ? colors.primaryForeground : colors.foreground }]}>
          {slot.code}
        </Text>
      ) : (
        <>
          <Text numberOfLines={2} style={[styles.markerName, { color: selected ? colors.primaryForeground : colors.foreground }]}>
            {name}
          </Text>
          <Text style={[styles.markerCode, { color: selected ? colors.primaryForeground : colors.mutedForeground }]}>
            {slot.code}
          </Text>
        </>
      )}
    </View>
  );
}

export function FormationEditorModal({
  source,
  onClose,
}: {
  source: Formation;
  onClose: () => void;
}) {
  const colors = useColors();
  const pitchColors = usePitchColors();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const { keeperAtTop, saveCustomFormation, phases: teamPhases, tactics: teamTactics } = useSquad();
  const [pitchWidth, setPitchWidth] = useState(Math.min(windowWidth - 64, 480));
  const markerWidth = Math.max(54, Math.min(74, pitchWidth * 0.21));
  const [draft, setDraft] = useState(() => makeDraft(source, pitchWidth, markerWidth));
  const [editorPhase, setEditorPhase] = useState<'attack' | DefenseBlockKey>('attack');
  const [selectedSlotId, setSelectedSlotId] = useState(draft.rows[0]?.slots[0]?.id ?? '');
  const [name, setName] = useState(`${source.name} Custom`);
  const [issue, setIssue] = useState<string | null>(null);
  const selectedSlot = draft.rows.flatMap((row) => row.slots).find((slot) => slot.id === selectedSlotId)
    ?? draft.rows[0]?.slots[0];
  const pitchHeight = pitchWidth / PITCH_ASPECT_RATIO;
  const displaySlotY = (slot: FormationSlot) =>
    keeperAtTop ? 100 - (slot.y ?? 50) : slot.y ?? 50;
  const updateSlot = (slotId: string, update: Partial<FormationSlot>) => {
    setDraft((current) => ({
      ...current,
      rows: current.rows.map((row) => ({
        ...row,
        slots: row.slots.map((slot) => slot.id === slotId ? { ...slot, ...update } : slot),
      })),
    }));
  };
  const blockFallback = useMemo(() => {
    if (editorPhase === 'attack') return new Map<string, { x: number; y: number }>();
    // A built-in base formation keeps its own block grid. The draft is marked
    // custom so edits stay local, but the grid lookup needs the source id.
    const gridFormation: Formation = source.custom
      ? draft
      : { ...draft, id: source.id, custom: false };
    const positions = getPhasePositions(
      gridFormation,
      'defense',
      { ...teamPhases, attackShape: 'balanced', transition: 'hold-shape', defense: editorPhase },
      { ...teamTactics, highPressing: editorPhase === 'high-press' },
      false,
    );
    return new Map<string, { x: number; y: number }>(positions.map(({ slot, longitudinal, lateral }) => {
      const point = toLegacyCustomScreenPoint({ longitudinal, lateral });
      return [slot.id, { x: point.left, y: point.top }];
    }));
  }, [draft, editorPhase, source, teamPhases, teamTactics]);
  const slotPoint = (slot: FormationSlot): { x: number; y: number } => {
    if (editorPhase === 'attack') return { x: slot.x ?? 50, y: slot.y ?? 50 };
    return slot.defense?.[editorPhase] ?? blockFallback.get(slot.id) ?? { x: 50, y: 50 };
  };
  const setSlotPoint = (slotId: string, x: number, y: number) => {
    const block = editorPhase;
    setDraft((current) => ({
      ...current,
      rows: current.rows.map((row) => ({
        ...row,
        slots: row.slots.map((slot) => {
          if (slot.id !== slotId) return slot;
          if (block === 'attack') return { ...slot, x, y };
          return { ...slot, defense: { ...slot.defense, [block]: { x, y } } };
        }),
      })),
    }));
  };
  const resetSelectedBlock = () => {
    if (!selectedSlot || editorPhase === 'attack') return;
    const block = editorPhase;
    setDraft((current) => ({
      ...current,
      rows: current.rows.map((row) => ({
        ...row,
        slots: row.slots.map((slot) => {
          if (slot.id !== selectedSlot.id || !slot.defense) return slot;
          const nextDefense = { ...slot.defense };
          delete nextDefense[block];
          return { ...slot, defense: Object.keys(nextDefense).length ? nextDefense : undefined };
        }),
      })),
    }));
  };
  const onDragMove = (slotId: string) => (x: number, y: number) => setSlotPoint(slotId, x, y);
  const moveSelected = (dx: number, dy: number) => {
    if (!selectedSlot) return;
    const point = slotPoint(selectedSlot);
    setSlotPoint(
      selectedSlot.id,
      clampXToPitch(point.x + dx, pitchWidth, markerWidth),
      clamp(point.y + dy * (keeperAtTop ? -1 : 1)),
    );
  };
  const save = () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setIssue('Enter a name for this formation.');
      return;
    }
    const clampedDraft: Formation = {
      ...draft,
      rows: draft.rows.map((row) => ({
        ...row,
        slots: row.slots.map((slot) => ({
          ...slot,
          ...(typeof slot.x === 'number'
            ? { x: clampXToPitch(slot.x, pitchWidth, markerWidth) }
            : {}),
          ...(slot.defense
            ? {
                defense: Object.fromEntries(
                  Object.entries(slot.defense).flatMap(([block, point]) => (
                    point ? [[block, { ...point, x: clampXToPitch(point.x, pitchWidth, markerWidth) }]] : []
                  )),
                ) as FormationSlot['defense'],
              }
            : {}),
        })),
      })),
    };
    const error = saveCustomFormation({ ...clampedDraft, name: trimmedName });
    if (error) {
      setIssue(error);
      return;
    }
    onClose();
  };
  // Wide enough for a three-letter role code such as CDM at the compact font size.
  const compactWidth = Math.max(30, Math.min(34, pitchWidth * 0.115));
  const slotLabel = (slot: FormationSlot) => slot.displayName || positionLabel(slot.code);
  const markerSlots = draft.rows.flatMap((row) => row.slots).map((slot) => {
    const point = slotPoint(slot);
    const screenY = keeperAtTop ? 100 - point.y : point.y;
    return { slot, point, screenY, cy: (screenY / 100) * pitchHeight };
  });
  // Hide the name on any marker whose full box would touch another marker.
  // Shrink to a role-code chip and recheck, so close lines read one by one.
  const selectedId = selectedSlot?.id;
  const compactSlots = new Set<string>();
  const boxState = (marker: (typeof markerSlots)[number]) => {
    const compact = compactSlots.has(marker.slot.id) && marker.slot.id !== selectedId;
    const boxWidth = compact ? compactWidth : markerWidth;
    const boxHeight = compact ? MARKER_COMPACT_HEIGHT : MARKER_HEIGHT;
    return {
      compact,
      width: boxWidth,
      height: boxHeight,
      cx: clampBoxLeft(marker.point.x, pitchWidth, boxWidth),
      cy: marker.cy,
    };
  };
  for (let pass = 0; pass < markerSlots.length; pass++) {
    let changed = false;
    for (let index = 0; index < markerSlots.length; index++) {
      for (let otherIndex = index + 1; otherIndex < markerSlots.length; otherIndex++) {
        const first = markerSlots[index];
        const second = markerSlots[otherIndex];
        const a = boxState(first);
        const b = boxState(second);
        const touches = Math.abs(a.cx - b.cx) < (a.width + b.width) / 2 + 2
          && Math.abs(a.cy - b.cy) < (a.height + b.height) / 2 + 2;
        if (!touches) continue;
        for (const marker of [first, second]) {
          if (marker.slot.id === selectedId || compactSlots.has(marker.slot.id)) continue;
          compactSlots.add(marker.slot.id);
          changed = true;
        }
      }
    }
    if (!changed) break;
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.overlay, { paddingTop: 28, paddingBottom: 28 }]}>
        <View style={[
          styles.sheet,
          {
            backgroundColor: colors.background,
            borderColor: colors.border,
            maxHeight: Math.min(windowHeight - 56, 820),
          },
        ]}>
          <View style={styles.header}>
            <View style={styles.headerCopy}>
              <Text style={[styles.eyebrow, { color: colors.primary }]}>FORMATION EDITOR</Text>
              <Text style={[styles.title, { color: colors.foreground }]}>Save As New Formation</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close formation editor" onPress={onClose} style={styles.closeButton}>
              <Feather name="x" size={22} color={colors.mutedForeground} />
            </Pressable>
          </View>
          <KeyboardAwareScrollViewCompat
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={[styles.help, { color: colors.mutedForeground }]}>
              Drag a marker to change its location. Select one to rename its label. Choose Attack for the base shape, or choose a defensive block to set separate positions for that block. Position roles stay the same for ratings and tactical guidance.
            </Text>
            <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Formation Name</Text>
            <TextInput
              value={name}
              onChangeText={(value) => { setName(value); setIssue(null); }}
              placeholder="e.g. 4-3-3 Wide Press"
              maxLength={48}
              returnKeyType="done"
              style={[styles.textInput, { backgroundColor: colors.secondary, borderColor: colors.border, color: colors.foreground }]}
              accessibilityLabel="Custom formation name"
              testID="custom-formation-name"
            />
            <View style={styles.phaseRow}>
              {PHASE_OPTIONS.map((option) => {
                const selected = editorPhase === option.id;
                return <Pressable
                  key={option.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  aria-pressed={selected}
                  testID={`formation-editor-phase-${option.id}`}
                  onPress={() => setEditorPhase(option.id)}
                  style={[
                    styles.phaseChip,
                    {
                      backgroundColor: selected ? colors.primary : colors.secondary,
                      borderColor: selected ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.phaseChipText, { color: selected ? colors.primaryForeground : colors.foreground }]}>{option.label}</Text>
                </Pressable>;
              })}
            </View>
            <Text style={[styles.phaseHint, { color: colors.mutedForeground }]}>
              {editorPhase === 'attack'
                ? 'Attack positions set the base shape.'
                : `Moving a marker now sets its ${PHASE_OPTIONS.find((option) => option.id === editorPhase)?.label.toLowerCase()} position.`}
            </Text>
            <View
              style={[
                styles.pitch,
                {
                  width: pitchWidth,
                  height: pitchHeight,
                  backgroundColor: pitchColors.pitch,
                  borderColor: pitchColors.pitchLine,
                },
              ]}
              onLayout={(event) => {
                const available = event.nativeEvent.layout.width;
                if (available > 0 && Math.abs(available - pitchWidth) > 2) setPitchWidth(available);
              }}
              testID="formation-editor-pitch"
            >
              <PitchMarkings color={pitchColors.pitchLine} testID="formation-editor-pitch-markings" />
              {markerSlots.map(({ slot, point, screenY }) => (
                <DraggableSlot
                  key={slot.id}
                  slot={{ ...slot, x: point.x, y: point.y }}
                  name={slotLabel(slot)}
                  selected={selectedSlot?.id === slot.id}
                  compact={compactSlots.has(slot.id) && selectedSlot?.id !== slot.id}
                  compactWidth={compactWidth}
                  screenY={screenY}
                  width={pitchWidth}
                  markerWidth={markerWidth}
                  keeperAtTop={keeperAtTop}
                  onSelect={() => { setSelectedSlotId(slot.id); setIssue(null); }}
                  onMove={onDragMove(slot.id)}
                />
              ))}
            </View>
            <Text style={[styles.fieldLabel, { color: colors.foreground }]}>
              Selected Position · {selectedSlot?.code ?? ''}
            </Text>
            <TextInput
              value={selectedSlot ? slotLabel(selectedSlot) : ''}
              onChangeText={(value) => {
                if (selectedSlot) updateSlot(selectedSlot.id, { displayName: value.trim() ? value : undefined });
              }}
              placeholder={selectedSlot ? positionLabel(selectedSlot.code) : 'Position label'}
              maxLength={28}
              returnKeyType="done"
              style={[styles.textInput, { backgroundColor: colors.secondary, borderColor: colors.border, color: colors.foreground }]}
              accessibilityLabel="Selected position display label"
              testID="custom-formation-position-label"
            />
            <View style={styles.moveControls}>
              <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Nudge Position</Text>
              <View style={styles.moveButtons}>
                <Pressable accessibilityRole="button" accessibilityLabel="Move position left" onPress={() => moveSelected(-2, 0)} style={[styles.moveButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
                  <Feather name="chevron-left" size={18} color={colors.foreground} />
                </Pressable>
                <View style={styles.verticalMoveButtons}>
                  <Pressable accessibilityRole="button" accessibilityLabel="Move position up" onPress={() => moveSelected(0, keeperAtTop ? -2 : -2)} style={[styles.moveButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
                    <Feather name="chevron-up" size={18} color={colors.foreground} />
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel="Move position down" onPress={() => moveSelected(0, 2)} style={[styles.moveButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
                    <Feather name="chevron-down" size={18} color={colors.foreground} />
                  </Pressable>
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel="Move position right" onPress={() => moveSelected(2, 0)} style={[styles.moveButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
                  <Feather name="chevron-right" size={18} color={colors.foreground} />
                </Pressable>
                <Text style={[styles.nudgeHint, { color: colors.mutedForeground }]}>Tap or drag · 2% per step</Text>
              </View>
              {editorPhase !== 'attack' && selectedSlot?.defense?.[editorPhase] ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={resetSelectedBlock}
                  testID="formation-editor-reset-block"
                  style={[styles.resetButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                >
                  <Text style={[styles.resetButtonText, { color: colors.foreground }]}>Use default block position</Text>
                </Pressable>
              ) : null}
            </View>
            {issue ? <Text style={[styles.issue, { color: colors.destructive }]}>{issue}</Text> : null}
          </KeyboardAwareScrollViewCompat>
          <View style={[styles.footer, { borderTopColor: colors.border }]}>
            <Pressable accessibilityRole="button" onPress={onClose} style={[styles.footerButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
              <Text style={[styles.footerButtonText, { color: colors.foreground }]}>Cancel</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={save} style={[styles.footerButton, styles.saveButton, { backgroundColor: colors.primary, borderColor: colors.primary }]} testID="save-custom-formation">
              <Feather name="save" size={16} color={colors.primaryForeground} />
              <Text style={[styles.footerButtonText, { color: colors.primaryForeground }]}>Save Formation</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: MODAL_SCRIM_COLOR,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  sheet: {
    width: '100%',
    maxWidth: 560,
    borderWidth: 1,
    borderRadius: 22,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
  },
  headerCopy: { flex: 1, gap: 2 },
  eyebrow: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 1 },
  title: { fontSize: TEXT_SIZE.dialog, fontWeight: TEXT_WEIGHT.bold },
  closeButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: 16, paddingBottom: 16, gap: 9, alignItems: 'stretch' },
  help: { fontSize: TEXT_SIZE.small, lineHeight: 19 },
  fieldLabel: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold, marginTop: 2 },
  textInput: {
    minHeight: 42,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: TEXT_SIZE.body,
  },
  pitch: {
    alignSelf: 'center',
    borderWidth: 1,
    borderRadius: 18,
    overflow: 'hidden',
    position: 'relative',
    marginVertical: 3,
  },
  marker: {
    position: 'absolute',
    minHeight: 36,
    width: 74,
    marginLeft: -37,
    marginTop: -18,
    borderWidth: 1.5,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    paddingVertical: 2,
    zIndex: 2,
    elevation: 3,
  },
  markerName: { fontSize: 9, lineHeight: 10, letterSpacing: -0.3, fontWeight: TEXT_WEIGHT.bold, textAlign: 'center' },
  markerCode: { fontSize: 8, fontWeight: TEXT_WEIGHT.semibold },
  markerCodeCompact: { fontSize: 9, fontWeight: TEXT_WEIGHT.bold, textAlign: 'center' },
  moveControls: { gap: 5 },
  moveButtons: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  verticalMoveButtons: { gap: 4 },
  moveButton: {
    width: 34,
    height: 30,
    borderWidth: 1,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nudgeHint: { marginLeft: 6, fontSize: TEXT_SIZE.caption },
  phaseRow: { flexDirection: 'row', gap: 6, marginTop: 2 },
  phaseChip: { flex: 1, minHeight: 38, borderWidth: 1, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  phaseChipText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  phaseHint: { fontSize: TEXT_SIZE.caption, lineHeight: 16 },
  resetButton: { marginTop: 4, minHeight: 38, borderWidth: 1, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  resetButtonText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  issue: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  footer: {
    flexDirection: 'row',
    gap: 8,
    padding: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerButton: {
    minHeight: 42,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    flex: 1,
    flexDirection: 'row',
    gap: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButton: { flex: 1.4 },
  footerButtonText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
});
