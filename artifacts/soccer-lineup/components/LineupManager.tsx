import React, { useEffect, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { Alert, Modal, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { DisclosureChevron } from '@/components/DisclosureChevron';
import { lineupMatches } from '@/data/lineups';
import { APP_ICON_REGISTRY } from '@/constants/iconRegistry';
import { formationDisplayName } from '@/data/squad';
import { ATTACK_SHAPES, TRANSITION_STYLES, DEFENSE_STYLES } from '@/data/phases';
import { useColors } from '@/hooks/useColors';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { MODAL_SCRIM_COLOR } from '@/constants/colors';
import { useSquad } from '@/store/SquadContext';
import { selectableCardPalette, submenuTogglePalette } from '@/components/submenuChoicePalette';

export function LineupManager({
  addRequest = 0,
  openRequest = 0,
  disabled = false,
  showTrigger = true,
  inlinePicker = false,
  startAddFlow = false,
  onComplete,
  onExpandedChange,
}: {
  addRequest?: number;
  openRequest?: number;
  disabled?: boolean;
  showTrigger?: boolean;
  inlinePicker?: boolean;
  startAddFlow?: boolean;
  onComplete?: () => void;
  onExpandedChange?: (expanded: boolean) => void;
}) {
  const colors = useColors();
  const squad = useSquad();
  const { savedLineups, activeLineupId, saveLineup, loadLineup, deleteLineup } = squad;
  const active = savedLineups.find((lineup) => lineup.id === activeLineupId);
  const dirty = active
    ? !lineupMatches(squad, active)
    : Object.values(squad.assignments).some(Boolean) ||
      squad.formationId !== '4-3-3' || squad.keeperAtTop ||
      squad.tactics.highPressing ||
      squad.phases.attackShape !== 'balanced' ||
      squad.phases.transition !== 'hold-shape' ||
      squad.phases.defense !== 'mid-block';
  const [expanded, setExpanded] = useState(false);
  const [addFlow, setAddFlow] = useState(inlinePicker && startAddFlow);
  const [name, setName] = useState('');
  const [issue, setIssue] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const selectorPalette = submenuTogglePalette(colors, expanded);
  useEffect(() => {
    onExpandedChange?.(expanded);
  }, [expanded, onExpandedChange]);
  useEffect(() => {
    if (inlinePicker || !addRequest) return;
    setExpanded(true);
    setAddFlow(true);
    setName('');
    setIssue(null);
    setNotice(null);
  }, [addRequest]);
  useEffect(() => {
    if (inlinePicker || !openRequest) return;
    setExpanded(true);
    setAddFlow(false);
    setName('');
    setIssue(null);
    setNotice(null);
  }, [openRequest]);
  const confirm = (title: string, message: string, action: () => void) => {
    if (Platform.OS === 'web') {
      if (window.confirm(`${title}\n${message}`)) action();
    } else {
      Alert.alert(title, message, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Confirm', onPress: action },
      ]);
    }
  };
  const save = (overwrite = false) => {
    const savedName = overwrite ? name.trim() || active?.name || '' : name;
    const error = saveLineup(savedName, overwrite ? active?.id : undefined);
    setIssue(error);
    if (!error) {
      setName('');
      setNotice(overwrite ? 'Saved lineup updated.' : 'New lineup saved.');
      if (!overwrite) setAddFlow(false);
    } else setNotice(null);
  };
  const pickerContent = (
    <>
      {!inlinePicker ? (
        <>
          <View style={styles.sheetHeader}>
            <View style={styles.copy}>
              <Text style={[styles.sheetTitle, { color: colors.foreground }]}>Saved lineups</Text>
              <Text numberOfLines={1} style={[styles.selectorSummary, { color: colors.mutedForeground }]}>
                {active?.name ?? 'Current draft'} · {savedLineups.length} saved{dirty ? ' · Unsaved changes' : ''}
              </Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close lineups"
              onPress={() => setExpanded(false)} hitSlop={8} style={styles.closeButton}
              testID="lineup-manager-close">
              <Feather name="x" size={20} color={colors.mutedForeground} />
            </Pressable>
          </View>
          <Text style={[styles.hint, { color: colors.mutedForeground }]}>
            {addFlow
              ? 'Save the current pitch as a new named lineup.'
              : 'Select a saved lineup to load it. Changes to the pitch stay separate until saved.'}
          </Text>
        </>
      ) : null}
      {addFlow || active ? (
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder={addFlow ? 'Lineup name (e.g. First half)' : 'Rename selected lineup'}
          placeholderTextColor={colors.mutedForeground}
          accessibilityLabel="Lineup name"
          autoFocus={addFlow}
          maxLength={36}
          onSubmitEditing={() => save(addFlow ? false : true)}
          returnKeyType="done"
          testID="lineup-name-input"
          style={[styles.input, { color: colors.foreground, borderColor: colors.border }]}
        />
      ) : null}
      {addFlow || active ? (
        <View style={styles.row}>
          {addFlow ? (
            <Pressable accessibilityRole="button" onPress={() => save()} testID="save-new-lineup"
              style={[styles.button, { backgroundColor: colors.primary, borderColor: colors.primary }]}>
              <Feather name="plus" size={15} color={colors.primaryForeground} />
              <Text style={[styles.buttonText, { color: colors.primaryForeground }]}>Save new lineup</Text>
            </Pressable>
          ) : active ? (
            <Pressable accessibilityRole="button" onPress={() => save(true)} testID="update-saved-lineup"
              style={[styles.button, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
              <Feather name="save" size={15} color={colors.primary} />
              <Text style={[styles.buttonText, { color: colors.foreground }]}>Update selected</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {issue ? <Text style={[styles.hint, { color: colors.destructive }]} accessibilityRole="alert">{issue}</Text> : null}
      {notice ? <Text style={[styles.hint, { color: colors.primary }]} accessibilityLiveRegion="polite">{notice}</Text> : null}
      <ScrollView
        style={[styles.savedOptions, inlinePicker && styles.inlineSavedOptions]}
        keyboardShouldPersistTaps="handled"
      >
        {savedLineups.length ? savedLineups.map((lineup) => {
          const selected = lineup.id === activeLineupId;
          const palette = selectableCardPalette(colors, selected);
          return (
            <View key={lineup.id} style={[
              styles.savedOption,
              { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
            ]}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected }}
                style={styles.savedOptionSelect}
                testID={`load-lineup-${lineup.id}`}
                onPress={() => {
                  const load = () => {
                    loadLineup(lineup.id);
                    setIssue(null);
                    setName('');
                    setNotice(`Loaded ${lineup.name}.`);
                    setExpanded(false);
                    onComplete?.();
                  };
                  if (dirty) {
                    confirm('Load saved lineup?',
                      'Unsaved field changes will be replaced. Use Add lineup on the Lineup page to save a separate copy, or Update selected to overwrite it.', load);
                  } else load();
                }}
              >
                <View style={styles.copy}>
                  <Text numberOfLines={1} style={[styles.title, { color: colors.foreground }]}>
                    {lineup.name}
                  </Text>
                  <Text numberOfLines={1} style={[styles.hint, { color: colors.mutedForeground }]}>
                    {formationDisplayName(lineup.formationId)} · {Object.values(lineup.assignments).filter(Boolean).length} / 11 players
                    {lineup.phases ? ` · ${ATTACK_SHAPES.find((item) => item.id === lineup.phases?.attackShape)?.label ?? 'Balanced'}` : ''}
                    {lineup.phases ? ` · ${TRANSITION_STYLES.find((item) => item.id === lineup.phases?.transition)?.label ?? 'Keep shape'}` : ''}
                    {lineup.phases ? ` · ${DEFENSE_STYLES.find((item) => item.id === lineup.phases?.defense)?.label ?? 'Mid block'}` : ''}
                  </Text>
                </View>
                {selected ? <Feather name="check-circle" size={18} color={colors.primary} /> : null}
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={`Delete lineup ${lineup.name}`}
                style={styles.delete} testID={`delete-lineup-${lineup.id}`}
                onPress={() => confirm('Delete saved lineup?',
                  `${lineup.name} will be removed. Your roster and current field will stay unchanged.`, () => {
                    deleteLineup(lineup.id);
                    setIssue(null);
                    setNotice('Saved lineup deleted. Current field kept.');
                  })}>
                <Feather name="trash-2" size={17} color={colors.destructive} />
              </Pressable>
            </View>
          );
        }) : (
          <Text style={[styles.emptyLineups, { color: colors.mutedForeground }]}>
            No saved lineups yet. Add the current setup with a name.
          </Text>
        )}
      </ScrollView>
    </>
  );

  return (
    <>
      {showTrigger ? (
        <View style={styles.container}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Manage saved lineups. ${active?.name ?? 'Current draft'}; ${savedLineups.length} saved${dirty ? ', unsaved changes' : ''}${disabled ? '. Save or discard the current preview first' : ''}`}
            accessibilityState={{ expanded }}
            disabled={disabled}
            onPress={() => {
              if (!expanded) {
                setAddFlow(false);
                setName('');
                setIssue(null);
                setNotice(null);
              }
              setExpanded(!expanded);
            }}
            testID="lineup-manager-toggle"
            style={[
              styles.selector,
              {
                backgroundColor: selectorPalette.backgroundColor,
                borderColor: selectorPalette.borderColor,
                opacity: disabled ? 0.55 : 1,
              },
            ]}
          >
            <Feather name={APP_ICON_REGISTRY.lineupPage.savedLineupSelector} size={18} color={selectorPalette.iconColor} />
            <View style={styles.copy}>
              <Text numberOfLines={1} style={[styles.title, { color: colors.foreground }]}>Lineup</Text>
              <Text numberOfLines={1} style={[styles.selectorSummary, { color: colors.mutedForeground }]}>
                {active?.name ?? 'Current draft'} · {savedLineups.length} saved{dirty ? ' · Unsaved changes' : ''}
              </Text>
            </View>
            <DisclosureChevron expanded={expanded} size={18} color={selectorPalette.chevronColor} />
          </Pressable>
        </View>
      ) : null}
      {inlinePicker ? (
        <View style={styles.inlinePickerContent} testID="lineup-manager-sheet">
          {pickerContent}
        </View>
      ) : (
        <Modal visible={expanded} transparent animationType="fade" onRequestClose={() => setExpanded(false)}>
          <View style={styles.modalOverlay}>
            <Pressable accessibilityLabel="Close lineups" onPress={() => setExpanded(false)} style={StyleSheet.absoluteFill} />
            <View accessibilityViewIsModal style={[styles.modalSheet, { backgroundColor: colors.background, borderColor: colors.border }]} testID="lineup-manager-sheet">
              {pickerContent}
            </View>
          </View>
        </Modal>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%', gap: 8 },
  selector: { minHeight: 54, borderWidth: 1, borderRadius: 14, paddingVertical: 8, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  copy: { flex: 1 },
  title: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  selectorSummary: { fontSize: TEXT_SIZE.caption, lineHeight: 14, marginTop: 2 },
  modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12, backgroundColor: MODAL_SCRIM_COLOR },
  modalSheet: { width: '100%', maxWidth: 480, maxHeight: '90%', borderWidth: 1, borderRadius: 22, paddingTop: 10, paddingHorizontal: 14, paddingBottom: 12, gap: 8 },
  inlinePickerContent: { width: '100%', gap: 8 },
  sheetHeader: { minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sheetTitle: { fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.bold },
  closeButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  hint: { fontSize: TEXT_SIZE.small, lineHeight: 17, marginTop: 3 },
  savedOptions: { flexGrow: 0, maxHeight: 360, marginTop: 4 },
  inlineSavedOptions: { maxHeight: 300 },
  savedOption: { minHeight: 56, borderWidth: 1, borderRadius: 12, marginBottom: 8, paddingLeft: 8, paddingRight: 4, flexDirection: 'row', alignItems: 'center', gap: 6 },
  savedOptionSelect: { flex: 1, minWidth: 0, minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 5 },
  input: { borderWidth: 1, borderRadius: 10, height: 44, paddingHorizontal: 12, fontSize: 13 },
  button: { flex: 1, minHeight: 40, borderWidth: 1, borderRadius: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  buttonText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
  emptyLineups: { paddingVertical: 14, textAlign: 'center', fontSize: TEXT_SIZE.small },
  delete: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
