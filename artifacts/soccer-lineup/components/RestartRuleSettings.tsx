import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { HelpQuestionMark } from '@/components/HelpTooltip';
import { AGE_WEIGHT_PROFILE_OPTIONS } from '@/data/ageWeightProfiles';
import { FOUL_INFRACTION_OPTIONS, RESTART_OPTIONS, type FoulInfractionType, type RestartType } from '@/data/gameday';
import { getRestartRule, type RestartRuleMap } from '@/data/restartRules';
import type { TacticalAgeGroup } from '@/data/weightProfiles';
import { useColors } from '@/hooks/useColors';
import { submenuChoicePalette } from '@/components/submenuChoicePalette';
import { useSquad } from '@/store/SquadContext';

export function RestartRuleSettings({ onHelp, wideLayout = false }: { onHelp?: () => void; wideLayout?: boolean }) {
  const colors = useColors();
  const { clubs, savedTeams, activeTeamId, clubRestartRules, saveClubRestartRules } = useSquad();
  const activeTeam = savedTeams.find((team) => team.id === activeTeamId);
  const [clubId, setClubId] = useState(activeTeam?.clubId ?? clubs[0]?.id ?? '');
  const [ages, setAges] = useState<string[]>([activeTeam?.ageGroup ?? '8U']);
  const [openId, setOpenId] = useState<FoulInfractionType | null>(null);
  const [draft, setDraft] = useState<RestartRuleMap>({});
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    if (!clubId && clubs.length) setClubId(activeTeam?.clubId ?? clubs[0].id);
  }, [activeTeam?.clubId, clubId, clubs]);
  const changeAge = (age: string) => {
    setAges((current) => current.includes(age)
      ? current.length === 1 ? current : current.filter((item) => item !== age)
      : [...current, age]);
    setDraft({});
    setSaved(false);
  };
  const displayedRestart = (infraction: FoulInfractionType) => {
    if (draft[infraction] !== undefined) return draft[infraction];
    const values = ages.map((age) => getRestartRule(clubRestartRules, clubId, age as TacticalAgeGroup, infraction));
    return values.every((value) => value === values[0]) ? values[0] : 'mixed';
  };
  const commit = () => {
    if (!clubId || !ages.length || Object.keys(draft).length === 0) return;
    saveClubRestartRules(clubId, ages as TacticalAgeGroup[], draft);
    setDraft({});
    setSaved(true);
  };
  return (
    <View style={styles.content}>
      <View style={[styles.selectionRow, wideLayout && styles.selectionRowWide]} testID="restart-rule-club-row">
        <View
          style={[styles.labelHeader, wideLayout && styles.labelHeaderWide]}
          testID="restart-rule-club-label"
        >
          <Text style={[styles.label, { color: colors.foreground }]}>Club</Text>
          {onHelp ? (
            <Pressable accessibilityRole="button" accessibilityLabel="About restart rules"
              onPress={onHelp} hitSlop={6} style={styles.helpButton} testID="restart-rules-help">
              <HelpQuestionMark />
            </Pressable>
          ) : null}
        </View>
        <View style={[styles.clubOptions, wideLayout && styles.optionsWide]} testID="restart-rule-club-options">
          {clubs.map((club) => {
            const selected = clubId === club.id;
            const palette = submenuChoicePalette(colors, selected);
            return (
              <Pressable key={club.id} onPress={() => { setClubId(club.id); setDraft({}); setSaved(false); }}
                style={[styles.chip, styles.clubChip, { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor }]}>
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.82}
                  style={[styles.clubChipText, { color: palette.textColor }]}>{club.name}</Text>
              </Pressable>
            );
          })}
          {!clubs.length ? <Text style={[styles.note, { color: colors.mutedForeground }]}>Create a club from Teams before configuring club-specific rules.</Text> : null}
        </View>
      </View>
      <View style={[styles.selectionRow, wideLayout && styles.selectionRowWide]} testID="restart-rule-age-row">
        <Text
          style={[styles.label, wideLayout && styles.labelWide, { color: colors.foreground }]}
          testID="restart-rule-age-label"
        >
          Apply rules to age levels
        </Text>
        <View style={[styles.ageOptions, wideLayout && styles.optionsWide]} testID="restart-rule-age-options">
          {AGE_WEIGHT_PROFILE_OPTIONS.map((item) => {
            const selected = ages.includes(item.id);
            const palette = submenuChoicePalette(colors, selected);
            return (
              <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`${item.label} age level`}
                accessibilityState={{ selected }} aria-pressed={selected} onPress={() => changeAge(item.id)}
                style={[styles.chip, styles.ageChip, { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor }]}>
                <Text numberOfLines={1} style={[styles.ageChipText, { color: palette.textColor }]}>{item.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      {FOUL_INFRACTION_OPTIONS.map((item) => {
        const value = displayedRestart(item.id);
        const open = openId === item.id;
        return (
          <View key={item.id} style={[styles.rule, { borderColor: colors.border, backgroundColor: colors.card }]}>
            <Pressable onPress={() => setOpenId(open ? null : item.id)} style={styles.ruleHead}>
              <Text style={[styles.ruleName, { color: colors.foreground }]}>{item.label}</Text>
              <Text style={[styles.value, { color: colors.primary }]}>{value === 'mixed' ? 'Mixed' : RESTART_OPTIONS.find((option) => option.id === value)?.label ?? 'Choose restart'}  {open ? '⌃' : '⌄'}</Text>
            </Pressable>
            {open ? <View style={styles.options}>{RESTART_OPTIONS.map((option) => {
              const selected = value === option.id;
              const palette = submenuChoicePalette(colors, selected);
              return <Pressable key={option.id} accessibilityState={{ selected }} onPress={() => { setDraft((current) => ({ ...current, [item.id]: option.id as RestartType })); setSaved(false); }} style={[styles.chip, { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor }]}><Text style={{ color: palette.textColor }}>{option.label}</Text></Pressable>;
            })}<Pressable onPress={() => { setDraft((current) => ({ ...current, [item.id]: null })); setSaved(false); }} style={[styles.chip, { backgroundColor: colors.secondary, borderColor: colors.border }]}><Text style={{ color: colors.foreground }}>No preset</Text></Pressable></View> : null}
          </View>
        );
      })}
      <Pressable onPress={commit} disabled={!clubId || !Object.keys(draft).length} style={[styles.save, { backgroundColor: colors.primary, opacity: clubId && Object.keys(draft).length ? 1 : 0.5 }]}>
        <Text style={{ color: colors.primaryForeground, fontWeight: '700' }}>{saved ? 'Saved' : 'Save restart rules'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 6 },
  selectionRow: { gap: 6 },
  selectionRowWide: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  note: { fontSize: 13, lineHeight: 18 },
  label: { fontSize: 14, fontWeight: '700', marginTop: 3 },
  labelWide: { width: 160, flexShrink: 0 },
  labelHeader: { minHeight: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  labelHeaderWide: { width: 160, flexShrink: 0 },
  helpButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  clubOptions: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  optionsWide: { flex: 1, minWidth: 0 },
  clubChip: { flexGrow: 1, flexBasis: 140, minWidth: 120, alignItems: 'center' },
  clubChipText: { textAlign: 'center', fontWeight: '700' },
  ageOptions: { width: '100%', flexDirection: 'row', flexWrap: 'nowrap', gap: 6 },
  ageChip: { flex: 1, minWidth: 0, alignItems: 'center', paddingHorizontal: 2 },
  ageChipText: { fontSize: 13, fontWeight: '700', textAlign: 'center' },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { minHeight: 38, paddingHorizontal: 10, paddingVertical: 7, borderWidth: 1, borderRadius: 10, justifyContent: 'center' },
  rule: { borderWidth: 1, borderRadius: 11, padding: 9, gap: 8 },
  ruleHead: { minHeight: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  ruleName: { flex: 1, fontSize: 14, fontWeight: '600' },
  value: { fontSize: 12, fontWeight: '700', textAlign: 'right' },
  save: { minHeight: 42, borderRadius: 11, alignItems: 'center', justifyContent: 'center', marginTop: 3 },
});
