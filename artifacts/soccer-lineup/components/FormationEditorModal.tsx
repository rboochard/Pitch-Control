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
import type { Formation, FormationSlot } from '@/data/squad';
import { getFormationSlotCoordinates, toLegacyCustomScreenPoint } from '@/data/formationLayout';

function clamp(value: number) {
  return Math.max(14, Math.min(86, value));
}

function makeDraft(source: Formation): Formation {
  const coordinates = new Map(getFormationSlotCoordinates(source).map(({ slot, longitudinal, lateral }) => [
    slot.id,
    toLegacyCustomScreenPoint({ longitudinal, lateral }),
  ]));
  const rows = source.rows.map((row, rowIndex) => ({
    ...row,
    slots: row.slots.map((slot, slotIndex) => ({
      ...slot,
      x: typeof slot.x === 'number'
        ? slot.x
        : coordinates.get(slot.id)?.left ?? ((slotIndex + 1) / (row.slots.length + 1)) * 100,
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

function DraggableSlot({
  slot,
  name,
  selected,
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
  screenY: number;
  width: number;
  markerWidth: number;
  keeperAtTop: boolean;
  onSelect: () => void;
  onMove: (x: number, y: number) => void;
}) {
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
        clamp(start.current.x + (gesture.dx / Math.max(width, 1)) * 100),
        clamp(start.current.y + (gesture.dy / Math.max(width / PITCH_ASPECT_RATIO, 1)) * 100 * (keeperAtTop ? -1 : 1)),
      );
    },
  }), [keeperAtTop, width]);

  return (
    <View
      {...panResponder.panHandlers}
      accessibilityRole="button"
      accessibilityLabel={`${name}, drag to move, tap to edit`}
      accessibilityState={{ selected }}
      style={[
        styles.marker,
        {
          left: `${slot.x ?? 50}%`,
          top: `${screenY}%`,
          width: markerWidth,
          marginLeft: -markerWidth / 2,
          backgroundColor: selected ? colors.primary : colors.secondary,
          borderColor: selected ? colors.primaryForeground : colors.pitchLine,
        },
      ]}
    >
      <Text numberOfLines={1} style={[styles.markerName, { color: selected ? colors.primaryForeground : colors.foreground }]}>
        {name}
      </Text>
      <Text style={[styles.markerCode, { color: selected ? colors.primaryForeground : colors.mutedForeground }]}>
        {slot.code}
      </Text>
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
  const { keeperAtTop, saveCustomFormation } = useSquad();
  const [draft, setDraft] = useState(() => makeDraft(source));
  const [selectedSlotId, setSelectedSlotId] = useState(draft.rows[0]?.slots[0]?.id ?? '');
  const [name, setName] = useState(`${source.name} Custom`);
  const [issue, setIssue] = useState<string | null>(null);
  const [pitchWidth, setPitchWidth] = useState(Math.min(windowWidth - 64, 480));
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
  const onDragMove = (slotId: string) => (x: number, y: number) => updateSlot(slotId, { x, y });
  const moveSelected = (dx: number, dy: number) => {
    if (!selectedSlot) return;
    updateSlot(selectedSlot.id, {
      x: clamp((selectedSlot.x ?? 50) + dx),
      y: clamp((selectedSlot.y ?? 50) + dy * (keeperAtTop ? -1 : 1)),
    });
  };
  const save = () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setIssue('Enter a name for this formation.');
      return;
    }
    const error = saveCustomFormation({ ...draft, name: trimmedName });
    if (error) {
      setIssue(error);
      return;
    }
    onClose();
  };
  const markerWidth = Math.max(62, Math.min(84, pitchWidth * 0.24));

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
              Drag a marker to change its location. Select one to rename its label. Position roles stay the same for ratings and tactical guidance.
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
              {draft.rows.flatMap((row) => row.slots).map((slot) => (
                <DraggableSlot
                  key={slot.id}
                  slot={slot}
                  name={slot.displayName || slot.code}
                  selected={selectedSlot?.id === slot.id}
                  screenY={displaySlotY(slot)}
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
              value={selectedSlot?.displayName ?? selectedSlot?.code ?? ''}
              onChangeText={(value) => {
                if (selectedSlot) updateSlot(selectedSlot.id, { displayName: value.trim() ? value : undefined });
              }}
              placeholder={selectedSlot?.code ?? 'Position label'}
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
    minHeight: 40,
    width: 84,
    marginLeft: -42,
    marginTop: -20,
    borderWidth: 1.5,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    paddingVertical: 2,
    zIndex: 2,
    elevation: 3,
  },
  markerName: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, textAlign: 'center' },
  markerCode: { fontSize: 9, fontWeight: TEXT_WEIGHT.semibold },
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
