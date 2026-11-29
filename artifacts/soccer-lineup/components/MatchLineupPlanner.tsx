import React, { useEffect, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from './AppControls';
import {
  selectableCardPalette,
  submenuChoicePalette,
  submenuTogglePalette,
} from '@/components/submenuChoicePalette';
import { HelpTooltip } from '@/components/HelpTooltip';
import { DisclosureContent } from '@/components/DisclosureContent';
import { DisclosureChevron } from '@/components/DisclosureChevron';
import { TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { formationDisplayName } from '@/data/squad';
import { getMatchLineupHistory, type MatchLineupPlan } from '@/data/matchLineups';
import type { GameDayMatch } from '@/data/gameday';
import { useColors } from '@/hooks/useColors';
import { insetSurfacePalette } from '@/components/surfacePalette';
import { useSquad } from '@/store/SquadContext';
import { MatchLineupHistoryPitch } from './MatchLineupHistoryPitch';

type Props = {
  match: GameDayMatch;
  seconds: number;
  openRequest?: number;
  allowPlanning?: boolean;
  inlineHistory?: boolean;
};

export function MatchLineupPlanner({
  match,
  seconds,
  openRequest = 0,
  allowPlanning = false,
  inlineHistory = false,
}: Props) {
  const colors = useColors();
  const { savedLineups, addMatchLineupPlan, removeMatchLineupPlan, applyMatchLineupPlan } = useSquad();
  const [expanded, setExpanded] = useState(false);
  const [historyExpanded, setHistoryExpanded] = useState(false);
  const [snapshotId, setSnapshotId] = useState<string | null>(null);
  const [snapshotView, setSnapshotView] = useState<'formation' | 'list'>('formation');
  const [lineupId, setLineupId] = useState('@draft');
  const [timing, setTiming] = useState<MatchLineupPlan['timing']>(match.status === 'scheduled' ? 'start' : 'minute');
  const [minute, setMinute] = useState('20');
  const [issue, setIssue] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const plans = (match.lineupPlans ?? []).filter((plan) => plan.timing !== 'start');
  const history = getMatchLineupHistory(match);
  const recentFirstHistory = [...history].reverse();
  const selectedHistorySnapshot =
    recentFirstHistory.find((snapshot) => snapshot.id === snapshotId) ?? recentFirstHistory[0] ?? null;
  const started = match.status !== 'scheduled';
  const ended = match.status === 'ended';
  useEffect(() => {
    if (openRequest) setExpanded(true);
  }, [openRequest]);
  useEffect(() => {
    if (started && timing === 'start') setTiming('minute');
  }, [started, timing]);
  const buttonStyle = { backgroundColor: colors.secondary, borderColor: colors.border };
  const planTogglePalette = submenuTogglePalette(colors, expanded);
  const historyTogglePalette = submenuTogglePalette(colors, historyExpanded);
  const badge = (selected: boolean) => {
    const palette = submenuChoicePalette(colors, selected);
    return { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor };
  };
  const add = () => {
    const selectedTiming = started && timing === 'start' ? 'minute' : timing;
    if (selectedTiming === 'minute' && !/^\d+$/.test(minute.trim())) {
      setIssue('Enter a whole match minute between 0 and 300.'); return;
    }
    const error = addMatchLineupPlan(match.id, lineupId, selectedTiming, selectedTiming === 'minute' ? Number(minute) : 0);
    setIssue(error);
    setNotice(error ? null : 'Plan saved. Changes count only when you apply them.');
  };
  const label = (plan: MatchLineupPlan) => plan.timing === 'start' ? 'Starting lineup'
    : plan.timing === 'halftime' ? 'Halftime' : `${plan.minute}′`;
  const due = (plan: MatchLineupPlan) => !plan.appliedAt && (plan.timing === 'minute'
    ? seconds >= plan.minute * 60 : plan.timing === 'halftime' && ['halftime', 'second-half', 'third-quarter', 'three-quarter-break', 'fourth-quarter'].includes(match.status));
  if (!allowPlanning && !plans.length && !history.length) return null;
  return (
    <View style={inlineHistory ? styles.inlineWrapper : [styles.wrapper, insetSurfacePalette(colors)]}>
      {plans.length || allowPlanning ? (
        <>
          {!inlineHistory ? (
            <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)}
              style={[styles.heading, { backgroundColor: planTogglePalette.backgroundColor, borderColor: planTogglePalette.borderColor }]}
              testID="match-lineup-plans-toggle">
              <Feather name="calendar" size={17} color={planTogglePalette.iconColor} />
              <Text style={[styles.title, { color: planTogglePalette.textColor }]}>
                {titleCaseHeader(`${allowPlanning ? 'Lineup Plans' : 'Saved Lineup Plans'} · ${plans.length}`)}
              </Text>
              <HelpTooltip
                title={allowPlanning ? 'Match lineup plans' : 'Saved lineup plans'}
                message={allowPlanning
                  ? 'Plan a saved lineup for a match minute. Apply it only when the change happens.'
                  : 'These saved lineup plans are kept from earlier matches. Apply or remove them here; new substitutions can be planned above.'}
                testID="match-lineup-plans-help"
              />
              <DisclosureChevron expanded={expanded} size={17} color={planTogglePalette.chevronColor} />
            </Pressable>
          ) : null}
          <DisclosureContent expanded={inlineHistory || expanded} contentStyle={styles.details}>
        {allowPlanning && !ended ? <>
          <View style={styles.choices}>
            <Pressable onPress={() => setLineupId('@draft')} accessibilityRole="button"
              accessibilityState={{ selected: lineupId === '@draft' }} testID="plan-lineup-draft"
              style={[styles.choice, badge(lineupId === '@draft')]}>
              <Text style={[styles.text, { color: lineupId === '@draft' ? colors.primaryForeground : colors.foreground }]}>Current pitch</Text>
            </Pressable>
            {savedLineups.map((lineup) => <Pressable key={lineup.id} onPress={() => setLineupId(lineup.id)}
              accessibilityRole="button" accessibilityState={{ selected: lineupId === lineup.id }}
              testID={`plan-lineup-${lineup.id}`} style={[styles.choice, badge(lineupId === lineup.id)]}>
              <Text style={[styles.text, { color: lineupId === lineup.id ? colors.primaryForeground : colors.foreground }]}>{lineup.name}</Text>
            </Pressable>)}
          </View>
          <>
            <View style={styles.choices}>
              {(['start', 'minute', 'halftime'] as const).filter((value) => !started || value !== 'start').map((value) =>
                <Pressable key={value} onPress={() => setTiming(value)} accessibilityRole="button"
                  accessibilityState={{ selected: timing === value }} testID={`plan-timing-${value}`} style={[styles.choice, badge(timing === value)]}>
                  <Text style={[styles.text, { color: timing === value ? colors.primaryForeground : colors.foreground }]}>{value === 'start' ? 'Starting' : value === 'minute' ? 'Match minute' : 'Halftime'}</Text>
                </Pressable>)}
            </View>
            {timing === 'minute' || (started && timing === 'start') ? <TextInput value={minute} onChangeText={setMinute}
              keyboardType="number-pad" accessibilityLabel="Planned match minute" testID="plan-minute-input"
              style={[styles.input, { color: colors.foreground, borderColor: colors.border }]} maxLength={3} /> : null}
            <Pressable onPress={add} accessibilityRole="button" testID="save-lineup-plan"
              style={[styles.choice, { backgroundColor: colors.primary, borderColor: colors.primary }]}>
              <Feather name="plus" size={16} color={colors.primaryForeground} />
              <Text style={[styles.text, { color: colors.primaryForeground }]}>{timing === 'start' && !started ? 'Set starting lineup' : 'Add plan'}</Text>
            </Pressable>
          </>
        </> : null}
        {issue ? <Text accessibilityRole="alert" style={[styles.hint, { color: colors.destructive }]}>{issue}</Text> : null}
        {notice ? <Text accessibilityLiveRegion="polite" style={[styles.hint, { color: colors.primary }]}>{notice}</Text> : null}
        {[...plans].sort((a, b) => (a.timing === 'start' ? -1 : b.timing === 'start' ? 1 : a.minute - b.minute)).map((plan) =>
          <View key={plan.id} style={[
            styles.plan,
            {
               backgroundColor: inlineHistory ? colors.secondary : colors.background,
               borderColor: due(plan) ? colors.primary : inlineHistory ? colors.border : colors.background,
            },
          ]}>
            <Text style={[styles.text, { color: colors.foreground }]}>{label(plan)} · {plan.name}{plan.appliedAt ? ' · Applied' : due(plan) ? ' · Due' : ''}</Text>
            <Text style={[styles.hint, { color: colors.mutedForeground }]}>{formationDisplayName(plan.formationId)} · {plan.players.length}/11 players · Saved copy</Text>
            {!plan.appliedAt && !ended ? <View style={styles.choices}>
              {started && plan.timing !== 'start' ? <Pressable accessibilityRole="button"
                onPress={() => {
                  const error = applyMatchLineupPlan(match.id, plan.id);
                  setIssue(error);
                  setNotice(error ? null : `Applied at ${Math.floor(seconds / 60)}′. Lineup history and minutes updated.`);
                }} testID={`apply-plan-${plan.id}`} style={[styles.choice, { backgroundColor: colors.primary, borderColor: colors.primary }]}>
                <Feather name="check" size={15} color={colors.primaryForeground} />
                <Text style={[styles.text, { color: colors.primaryForeground }]}>Apply now</Text>
              </Pressable> : <Text style={[styles.hint, { color: colors.mutedForeground }]}>{plan.timing === 'start' ? 'Used when you press Start match.' : 'Available after kickoff.'}</Text>}
              <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${plan.name} plan`}
                onPress={() => removeMatchLineupPlan(match.id, plan.id)} testID={`remove-plan-${plan.id}`} style={[styles.choice, buttonStyle]}>
                <Feather name="trash-2" size={15} color={colors.mutedForeground} />
                <Text style={[styles.text, { color: colors.foreground }]}>Remove</Text>
              </Pressable>
            </View> : null}
          </View>)}
          </DisclosureContent>
        </>
      ) : null}
      {history.length ? inlineHistory ? (
        <>
          <View style={styles.inlineHistoryList} testID="match-lineup-history-list">
            {recentFirstHistory.map((snapshot) => {
              const selected = selectedHistorySnapshot?.id === snapshot.id;
              const palette = selectableCardPalette(colors, selected);
              return (
                <Pressable
                  key={snapshot.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Show lineup at ${Math.floor(snapshot.elapsedSeconds / 60)} minutes`}
                  accessibilityState={{ selected }}
                  aria-pressed={selected}
                  onPress={() => setSnapshotId(snapshot.id)}
                  style={[
                    styles.inlineHistoryEntry,
                    { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                  ]}
                  testID={`match-lineup-history-snapshot-${snapshot.id}`}
                >
                  <Text style={[styles.inlineHistoryMinute, { color: palette.textColor }]}>
                    {Math.floor(snapshot.elapsedSeconds / 60)}′
                  </Text>
                  <View style={styles.inlineHistoryCopy}>
                    <Text numberOfLines={1} style={[styles.text, { color: palette.textColor }]}>
                      {snapshot.name || 'Lineup change'}
                    </Text>
                    <Text numberOfLines={1} style={[styles.hint, { color: palette.textColor, opacity: 0.82 }]}>
                      {snapshot.formationId ? formationDisplayName(snapshot.formationId) : 'Formation not recorded'} · {snapshot.players.length} on field
                    </Text>
                  </View>
                  {selected ? (
                    <Feather
                      name="check-circle"
                      size={16}
                      color={colors.primary}
                      testID={`match-lineup-history-selected-${snapshot.id}`}
                    />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
          {selectedHistorySnapshot ? (
            <View style={styles.inlineHistoryPreview} testID="match-lineup-history-preview">
              <MatchLineupHistoryPitch snapshot={selectedHistorySnapshot} />
            </View>
          ) : null}
        </>
      ) : <>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: historyExpanded }}
          onPress={() => setHistoryExpanded(!historyExpanded)}
          style={[styles.heading, { backgroundColor: historyTogglePalette.backgroundColor, borderColor: historyTogglePalette.borderColor }]}
          testID="match-lineup-history-toggle">
          <Feather name="clock" size={17} color={historyTogglePalette.iconColor} />
          <Text style={[styles.title, { color: historyTogglePalette.textColor }]}>{titleCaseHeader(`Lineup history · ${history.length}`)}</Text>
          <DisclosureChevron expanded={historyExpanded} size={17} color={historyTogglePalette.chevronColor} />
        </Pressable>
        <DisclosureContent expanded={historyExpanded}>
          {recentFirstHistory.map((snapshot) => <View key={snapshot.id} style={[styles.plan, insetSurfacePalette(colors)]}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: snapshotId === snapshot.id }}
            onPress={() => setSnapshotId(snapshotId === snapshot.id ? null : snapshot.id)}
            style={[
              styles.heading,
              {
                backgroundColor: submenuTogglePalette(colors, snapshotId === snapshot.id).backgroundColor,
                borderColor: submenuTogglePalette(colors, snapshotId === snapshot.id).borderColor,
              },
            ]}
            testID={`view-lineup-history-${snapshot.id}`}>
            <Text style={[styles.text, { color: colors.foreground }]}>{Math.floor(snapshot.elapsedSeconds / 60)}′ · {snapshot.name}</Text>
              <DisclosureChevron
                expanded={snapshotId === snapshot.id}
                size={15}
                color={submenuTogglePalette(colors, snapshotId === snapshot.id).chevronColor}
              />
          </Pressable>
          <DisclosureContent expanded={snapshotId === snapshot.id}>
            <>
            <Text style={[styles.hint, { color: colors.mutedForeground }]}>{snapshot.formationId ? formationDisplayName(snapshot.formationId) : 'Formation not recorded'} · {snapshot.players.length} on field</Text>
            <View style={styles.snapshotViewChoices}>
              {([
                { id: 'formation', label: 'Formation', icon: 'map' },
                { id: 'list', label: 'List', icon: 'list' },
              ] as const).map((option) => {
                const selected = snapshotView === option.id;
                const palette = submenuChoicePalette(colors, selected);
                return (
                  <Pressable key={option.id} accessibilityRole="button" accessibilityState={{ selected }}
                    onPress={() => setSnapshotView(option.id)} style={[
                      styles.snapshotViewChoice,
                      { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                    ]} testID={`match-lineup-history-view-${option.id}`}>
                    <Feather name={option.icon} size={14} color={selected ? colors.primaryForeground : colors.mutedForeground} />
                    <Text style={[styles.text, { color: selected ? colors.primaryForeground : colors.foreground }]}>{option.label}</Text>
                  </Pressable>
                );
              })}
            </View>
            {snapshotView === 'formation' ? (
              <MatchLineupHistoryPitch snapshot={snapshot} />
            ) : (
              <View style={styles.positions} testID="match-lineup-history-player-list">
                {snapshot.players.map((entry) => <View key={entry.slotId} style={[styles.position, buttonStyle]}>
                  <Text style={[styles.text, { color: colors.primary }]}>{entry.positionCode}</Text>
                  <Text style={[styles.text, { color: colors.foreground }]}>{entry.playerName}</Text>
                </View>)}
              </View>
            )}
            </>
          </DisclosureContent>
          </View>)}
        </DisclosureContent>
      </> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 7, borderWidth: 1, borderRadius: 12, padding: 8 },
  inlineWrapper: { gap: 8 },
  heading: { minHeight: 42, borderWidth: 1, borderRadius: 11, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingVertical: 5 },
  title: { flex: 1, fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  text: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold, flexShrink: 1 },
  hint: { fontSize: TEXT_SIZE.small, lineHeight: 18 },
  details: { gap: 9 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, alignItems: 'center' },
  choice: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 5 },
  snapshotViewChoices: { flexDirection: 'row', gap: 6 },
  inlineHistoryList: { gap: 6 },
  inlineHistoryEntry: { minHeight: 44, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 9 },
  inlineHistoryMinute: { minWidth: 36, fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold, fontVariant: ['tabular-nums'] },
  inlineHistoryCopy: { flex: 1, minWidth: 0 },
  inlineHistoryPreview: { marginTop: 2 },
  snapshotViewChoice: { minHeight: 34, borderWidth: 1, borderRadius: 10, paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, fontSize: TEXT_SIZE.body },
  plan: { borderWidth: 1, borderRadius: 10, padding: 10, gap: 7 },
  positions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  position: { borderWidth: 1, borderRadius: 8, padding: 7, width: '48%', gap: 3 },
});
