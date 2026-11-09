import React, { useEffect, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { Alert, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { lineupMatches } from '@/data/lineups';
import { formationDisplayName } from '@/data/squad';
import { ATTACK_SHAPES, TRANSITION_STYLES, DEFENSE_STYLES } from '@/data/phases';
import { useColors } from '@/hooks/useColors';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { useSquad } from '@/store/SquadContext';
import { submenuTogglePalette } from '@/components/submenuChoicePalette';

export function LineupManager({ addRequest = 0 }: { addRequest?: number }) {
  const colors = useColors();
  const compactCardStyle = useCompactCardStyle();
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
  const [name, setName] = useState('');
  const [issue, setIssue] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const selectorPalette = submenuTogglePalette(colors, expanded);
  useEffect(() => {
    if (!addRequest) return;
    setExpanded(true);
    setName('');
    setIssue(null);
    setNotice(null);
  }, [addRequest]);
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
    } else setNotice(null);
  };
  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Manage saved lineups. ${active?.name ?? 'Current draft'}; ${savedLineups.length} saved${dirty ? ', unsaved changes' : ''}`}
        accessibilityState={{ expanded }}
        onPress={() => setExpanded(!expanded)}
        testID="lineup-manager-toggle"
        style={[
          styles.selector,
          {
            backgroundColor: selectorPalette.backgroundColor,
            borderColor: selectorPalette.borderColor,
          },
        ]}
      >
        <View style={styles.selectorContent}>
          <View style={styles.selectorTitleSlot}>
            <View style={styles.selectorTitleGroup} testID="lineup-manager-toggle-title-group">
              <Feather name="save" size={16} color={selectorPalette.iconColor} />
              <Text numberOfLines={1} style={[styles.selectorTitle, { color: colors.foreground }]}>Lineups</Text>
            </View>
          </View>
          <View style={styles.selectorChevron}>
            <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={selectorPalette.chevronColor} />
          </View>
        </View>
      </Pressable>
      {expanded ? (
        <View style={[compactCardStyle(styles.detailsCard), { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text numberOfLines={1} style={[styles.selectorSummary, { color: colors.mutedForeground }]} testID="lineup-current-summary">
            {active?.name ?? 'Current draft'} · {savedLineups.length} saved{dirty ? ' · Unsaved changes' : ''}
          </Text>
          <Text style={[styles.hint, { color: colors.mutedForeground }]}>
            All lineups share this team’s roster. Add lineup saves a named copy of the current pitch; Update changes the selected saved lineup.
          </Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Lineup name (e.g. First half)"
            placeholderTextColor={colors.mutedForeground}
            accessibilityLabel="Lineup name"
            autoFocus={addRequest > 0}
            maxLength={36}
            onSubmitEditing={() => save()}
            returnKeyType="done"
            testID="lineup-name-input"
            style={[styles.input, { color: colors.foreground, borderColor: colors.border }]}
          />
          <View style={styles.row}>
            <Pressable accessibilityRole="button" onPress={() => save()} testID="save-new-lineup"
              style={[styles.button, { backgroundColor: colors.primary }]}>
              <Feather name="plus" size={15} color={colors.primaryForeground} />
              <Text style={[styles.buttonText, { color: colors.primaryForeground }]}>Add lineup</Text>
            </Pressable>
            {active ? (
              <Pressable accessibilityRole="button" onPress={() => save(true)} testID="update-saved-lineup"
                style={[styles.button, { backgroundColor: colors.secondary }]}>
                <Feather name="save" size={15} color={colors.secondaryForeground} />
                <Text style={[styles.buttonText, { color: colors.secondaryForeground }]}>Update selected</Text>
              </Pressable>
            ) : null}
          </View>
          {issue ? <Text style={[styles.hint, { color: colors.destructive }]} accessibilityRole="alert">{issue}</Text> : null}
          {notice ? <Text style={[styles.hint, { color: colors.primary }]} accessibilityLiveRegion="polite">{notice}</Text> : null}
          <ScrollView style={{ maxHeight: 220 }} keyboardShouldPersistTaps="handled">
            {savedLineups.map((lineup) => (
              <View key={lineup.id} style={[styles.savedRow, { borderTopColor: colors.border }]}>
                <Pressable accessibilityRole="button" style={styles.copy} testID={`load-lineup-${lineup.id}`}
                  onPress={() => {
                    const load = () => {
                      loadLineup(lineup.id);
                      setIssue(null);
                      setName('');
                      setNotice(`Loaded ${lineup.name}.`);
                    };
                    if (dirty) {
                      confirm('Load saved lineup?',
                        'Unsaved field changes will be replaced. Use Add lineup or Update first to keep them.', load);
                    } else load();
                  }}>
                  <Text style={[styles.title, { color: lineup.id === activeLineupId ? colors.primary : colors.foreground }]}>
                    {lineup.name}{lineup.id === activeLineupId ? ' · Selected' : ''}
                  </Text>
                  <Text style={[styles.hint, { color: colors.mutedForeground }]}>
                    {formationDisplayName(lineup.formationId)} · {Object.values(lineup.assignments).filter(Boolean).length} / 11 players
                    {lineup.phases ? ` · ${ATTACK_SHAPES.find((item) => item.id === lineup.phases?.attackShape)?.label ?? 'Balanced'}` : ''}
                    {lineup.phases ? ` · ${TRANSITION_STYLES.find((item) => item.id === lineup.phases?.transition)?.label ?? 'Keep shape'}` : ''}
                    {lineup.phases ? ` · ${DEFENSE_STYLES.find((item) => item.id === lineup.phases?.defense)?.label ?? 'Mid block'}` : ''}
                  </Text>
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
            ))}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%', gap: 8 },
  selector: { minHeight: 44, borderWidth: 1, borderRadius: 11, paddingHorizontal: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  selectorContent: { width: '100%', flexDirection: 'row', alignItems: 'center' },
  selectorTitleSlot: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center' },
  selectorTitleGroup: { maxWidth: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  selectorTitle: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold, textAlign: 'center' },
  selectorChevron: { width: 16, alignItems: 'flex-end', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  copy: { flex: 1 },
  title: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  selectorSummary: { fontSize: TEXT_SIZE.caption, lineHeight: 14, marginTop: 2 },
  detailsCard: { padding: 13, borderWidth: 1, borderRadius: 15, gap: 10 },
  hint: { fontSize: TEXT_SIZE.small, lineHeight: 17, marginTop: 3 },
  input: { borderWidth: 1, borderRadius: 10, height: 44, paddingHorizontal: 12, fontSize: 13 },
  button: { flex: 1, minHeight: 40, borderRadius: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  buttonText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
  savedRow: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, paddingVertical: 8, gap: 8 },
  delete: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
