import { Feather } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { GoalEntryModal } from '@/components/GoalEntryModal';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { MatchActionModal } from '@/components/MatchActionModal';
import { SettingsShortcut } from '@/components/SettingsShortcut';
import { TeamContextSwitcher } from '@/components/TeamContextSwitcher';
import { ScreenHeader, screenHeaderTopPadding } from '@/components/ScreenHeader';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { formatSeasonRosterPath } from '@/data/organizations';
import { FORMATIONS, formationDisplayName } from '@/data/squad';
import {
  GOAL_TYPE_OPTIONS,
  MATCH_ACTION_OPTIONS,
  type GameDayMatch,
  type GoalType,
  type MatchActionType,
} from '@/data/gameday';
import { useColors } from '@/hooks/useColors';
import { useSquad } from '@/store/SquadContext';

type MatchView = 'match' | 'stats';

function displayMatchName(match: GameDayMatch): string {
  const opponent = match.opponentName.trim() || 'Opponent TBD';
  return `vs. ${opponent} · ${matchDateLabel(match.date)}`;
}

function matchDateLabel(date: string): string {
  if (!date) return 'Date not set';
  const matchDate = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!matchDate) return 'Date not set';
  const [, year, month, day] = matchDate;
  const parsed = new Date(Number(year), Number(month) - 1, Number(day));
  return Number.isNaN(parsed.getTime())
    ? 'Date not set'
    : parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function eventTimestamp(recordedAt: string): string {
  const parsed = new Date(recordedAt);
  return Number.isNaN(parsed.getTime())
    ? 'Time unavailable'
    : parsed.toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });
}

function actionParticipants(action: GameDayMatch['actions'][number]): string {
  if (action.type === 'good-pass') {
    return `${action.fromPlayerName ?? 'Unknown passer'} → ${action.toPlayerName ?? 'Unknown receiver'}`;
  }
  return action.playerName ?? 'Unknown player';
}

function confirmAction(title: string, message: string, action: () => void): void {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n${message}`)) action();
  } else {
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: action },
    ]);
  }
}

export default function GameDayScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const {
    players,
    assignments,
    formation,
    ready,
    savedTeams,
    activeTeamId,
    clubs,
    teams,
    seasons,
    matches,
    activeMatchId,
    createMatch,
    selectMatch,
    updateMatch,
    setMatchStatus,
    startGame,
    recordSubstitution,
    recordOpponentEvent,
    deleteMatch,
    addGoal,
    deleteGoal,
    addMatchAction,
    deleteMatchAction,
  } = useSquad();
  const [view, setView] = useState<MatchView>('match');
  const [goalModalVisible, setGoalModalVisible] = useState(false);
  const [actionType, setActionType] = useState<MatchActionType | null>(null);
  const [opponentPlayerDraft, setOpponentPlayerDraft] = useState('');
  const [formationExpanded, setFormationExpanded] = useState(false);
  const [subOutId, setSubOutId] = useState<string | null>(null);
  const [subInId, setSubInId] = useState<string | null>(null);
  const [, setClockTick] = useState(0);

  const activeRoster = savedTeams.find((roster) => roster.id === activeTeamId);
  const activeTeamName = activeRoster
    ? formatSeasonRosterPath(activeRoster, clubs, teams, seasons)
    : 'Current roster';
  const activeMatch = matches.find((match) => match.id === activeMatchId) ?? null;
  const assignedSlots = formation.rows.flatMap((row) => row.slots);
  const assignedPlayerIds = assignedSlots.flatMap((slot) => assignments[slot.id] ? [assignments[slot.id]!] : []);
  const eligiblePlayers = activeMatch
    ? players.filter((player) => !activeMatch.absentPlayerIds.includes(player.id))
    : players;
  useEffect(() => {
    if (!activeMatch?.clockStartedAt) return;
    const timer = setInterval(() => setClockTick((tick) => tick + 1), 1000);
    return () => clearInterval(timer);
  }, [activeMatch?.clockStartedAt]);
  const matchSeconds = activeMatch
    ? activeMatch.elapsedSeconds + (activeMatch.clockStartedAt
      ? Math.max(0, Math.floor((Date.now() - new Date(activeMatch.clockStartedAt).getTime()) / 1000))
      : 0)
    : 0;
  const currentMinute = Math.floor(matchSeconds / 60);
  const onField = useMemo(() => {
    if (!activeMatch) return [];
    const slots = new Map(activeMatch.startingLineup.map((entry) => [entry.slotId, entry]));
    for (const sub of activeMatch.substitutions) {
      const current = slots.get(sub.slotId);
      if (current?.playerId === sub.playerOffId) {
        slots.set(sub.slotId, { ...current, playerId: sub.playerOnId, playerName: sub.playerOnName });
      }
    }
    return [...slots.values()];
  }, [activeMatch?.startingLineup, activeMatch?.substitutions]);
  const playerMinutes = useMemo(() => {
    if (!activeMatch) return new Map<string, number>();
    const totals = new Map<string, number>();
    const entered = new Map(activeMatch.startingLineup.map((entry) => [entry.playerId, 0]));
    for (const sub of activeMatch.substitutions) {
      const started = entered.get(sub.playerOffId);
      if (started !== undefined) {
        totals.set(sub.playerOffId, (totals.get(sub.playerOffId) ?? 0) + Math.max(0, sub.minute - started));
        entered.delete(sub.playerOffId);
      }
      entered.set(sub.playerOnId, sub.minute);
    }
    for (const [playerId, started] of entered) {
      totals.set(playerId, (totals.get(playerId) ?? 0) + Math.max(0, currentMinute - started));
    }
    return totals;
  }, [activeMatch?.startingLineup, activeMatch?.substitutions, currentMinute]);
  const matchParticipants = useMemo(() => {
    if (!activeMatch) return [] as { id: string; name: string }[];
    const names = new Map<string, string>();
    for (const starter of activeMatch.startingLineup) names.set(starter.playerId, starter.playerName);
    for (const sub of activeMatch.substitutions) names.set(sub.playerOnId, sub.playerOnName);
    return [...names].map(([id, name]) => ({ id, name }));
  }, [activeMatch?.startingLineup, activeMatch?.substitutions]);
  const topInset = screenHeaderTopPadding(insets.top);
  const bottomInset = Platform.OS === 'web' ? 112 : insets.bottom + 102;
  const formationOptions = FORMATIONS.filter((formation) => !formation.legacy);
  const goalBreakdown = useMemo(() => {
    const scorers = new Map<string, number>();
    const assisters = new Map<string, number>();
    const types = new Map<GoalType, number>();
    for (const goal of activeMatch?.goals ?? []) {
      scorers.set(goal.scorerName, (scorers.get(goal.scorerName) ?? 0) + 1);
      if (goal.assisterName) {
        assisters.set(goal.assisterName, (assisters.get(goal.assisterName) ?? 0) + 1);
      }
      types.set(goal.type, (types.get(goal.type) ?? 0) + 1);
    }
    return {
      scorers: [...scorers.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
      assisters: [...assisters.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
      types,
    };
  }, [activeMatch?.goals]);
  const actionCounts = useMemo(() => {
    const counts: Record<MatchActionType, number> = {
      'good-pass': 0,
      'good-tackle': 0,
      'good-save': 0,
    };
    for (const action of activeMatch?.actions ?? []) counts[action.type] += 1;
    return counts;
  }, [activeMatch?.actions]);

  const addNewMatch = () => {
    const matchId = createMatch();
    selectMatch(matchId);
    setView('match');
  };

  const updateCurrentMatch = (patch: Partial<Pick<GameDayMatch, 'opponentName' | 'date' | 'time' | 'location' | 'opponentFormationId' | 'opponentRoster' | 'absentPlayerIds' | 'selectedStarterPlayerIds'>>) => {
    if (activeMatch) updateMatch(activeMatch.id, patch);
  };

  const addOpponentPlayer = () => {
    const name = opponentPlayerDraft.trim().slice(0, 48);
    if (!name || !activeMatch) return;
    const alreadyListed = activeMatch.opponentRoster.some((player) => player.toLowerCase() === name.toLowerCase());
    if (!alreadyListed) updateCurrentMatch({ opponentRoster: [...activeMatch.opponentRoster, name] });
    setOpponentPlayerDraft('');
  };

  const removeOpponentPlayer = (name: string) => {
    updateCurrentMatch({
      opponentRoster: activeMatch?.opponentRoster.filter((player) => player !== name) ?? [],
    });
  };

  const removeGoal = (goalId: string, scorerName: string) => {
    if (!activeMatch) return;
    confirmAction(
      'Delete goal?',
      `Remove ${scorerName}’s goal from this match’s stats?`,
      () => deleteGoal(activeMatch.id, goalId),
    );
  };

  const removeMatchAction = (actionId: string, label: string) => {
    if (!activeMatch) return;
    confirmAction(
      'Delete event?',
      `Remove this ${label.toLowerCase()} from the match log?`,
      () => deleteMatchAction(activeMatch.id, actionId),
    );
  };

  const removeCurrentMatch = () => {
    if (!activeMatch) return;
    confirmAction(
      'Delete this game?',
      'This also deletes its opponent details and match events. This cannot be undone.',
      () => deleteMatch(activeMatch.id),
    );
  };

  if (!ready) {
    return (
      <View style={[styles.loading, { backgroundColor: colors.background }]}>
        <Text style={[styles.body, { color: colors.mutedForeground }]}>Loading game day…</Text>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <KeyboardAwareScrollViewCompat
        style={styles.flex}
        contentContainerStyle={[
          styles.content,
          { paddingTop: topInset, paddingBottom: bottomInset },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <ScreenHeader
          title="Games"
          subtitle={<TeamContextSwitcher />}
          rightAction={
            <View style={styles.headerActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add game"
                onPress={addNewMatch}
                style={[styles.newMatchButton, { backgroundColor: colors.primary }]}
                testID="gameday-new-match"
              >
                <Feather name="plus" size={17} color={colors.primaryForeground} />
                <Text style={[styles.actionText, { color: colors.primaryForeground }]}>Add game</Text>
              </Pressable>
              <SettingsShortcut />
            </View>
          }
        />

        {matches.length ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.matchList}
          >
            {matches.map((match) => {
              const selected = match.id === activeMatchId;
              return (
                <Pressable
                  key={match.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => {
                    selectMatch(match.id);
                    setView('match');
                  }}
                  style={[
                    styles.matchChip,
                    {
                      backgroundColor: selected ? colors.primary : colors.card,
                      borderColor: selected ? colors.primary : colors.border,
                    },
                  ]}
                  testID={`gameday-match-${match.id}`}
                >
                  <Text
                    numberOfLines={1}
                    style={[styles.matchChipTitle, { color: selected ? colors.primaryForeground : colors.foreground }]}
                  >
                    {displayMatchName(match)}
                  </Text>
                  <Text style={[styles.matchChipDate, { color: selected ? colors.primaryForeground : colors.mutedForeground }]}>
                    Game {match.gameNumber}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : (
          <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Feather name="calendar" size={24} color={colors.primary} />
            <Text style={[styles.cardTitle, { color: colors.foreground }]}>No games saved</Text>
            <Text style={[styles.body, { color: colors.mutedForeground }]}>
              Create a game to save the opponent, formation, and match stats for {activeTeamName}.
            </Text>
          </View>
        )}

        {activeMatch ? (
          <>
            <View style={[styles.segment, { backgroundColor: colors.card, borderColor: colors.border }]}>
              {(['match', 'stats'] as const).map((section) => {
                const selected = view === section;
                return (
                  <Pressable
                    key={section}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setView(section)}
                    style={[
                      styles.segmentButton,
                      { backgroundColor: selected ? colors.primary : 'transparent' },
                    ]}
                    testID={`gameday-view-${section}`}
                  >
                    <Text style={[styles.segmentText, { color: selected ? colors.primaryForeground : colors.mutedForeground }]}>
                      {section === 'match' ? 'Match' : 'Stats'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>Game lineup</Text>
              <Text style={[styles.body, { color: colors.mutedForeground }]}>
                {activeMatch.status === 'scheduled'
                  ? 'Mark absences, then start from the current lineup. Changes are saved with this game.'
                  : `${activeMatch.status === 'ended' ? 'Final' : activeMatch.status.replace('-', ' ')} · ${currentMinute} min`}
              </Text>
              {activeMatch.status === 'scheduled' ? (
                <>
                  <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Unavailable</Text>
                  <View style={styles.rosterChips}>
                    {players.map((player) => {
                      const absent = activeMatch.absentPlayerIds.includes(player.id);
                      const name = player.nickname || player.firstName || player.lastName || 'Player';
                      return (
                        <Pressable
                          key={player.id}
                          accessibilityRole="button"
                          accessibilityState={{ selected: absent }}
                          onPress={() => updateCurrentMatch({
                            absentPlayerIds: absent
                              ? activeMatch.absentPlayerIds.filter((id) => id !== player.id)
                              : [...activeMatch.absentPlayerIds, player.id],
                          })}
                          style={[styles.rosterChip, { backgroundColor: absent ? colors.destructive : colors.background, borderColor: colors.border }]}
                        >
                          <Text style={[styles.rosterChipText, { color: absent ? colors.primaryForeground : colors.foreground }]}>
                            {absent ? '× ' : ''}{name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Text style={[styles.fieldLabel, { color: colors.foreground, marginTop: 10 }]}>Starting lineup</Text>
                  <Text style={[styles.body, { color: colors.mutedForeground }]}>
                    Choose from the current pitch assignments. Players marked unavailable are excluded.
                  </Text>
                  <View style={styles.rosterChips}>
                    {assignedSlots.map((slot) => {
                      const playerId = assignments[slot.id];
                      const player = players.find((candidate) => candidate.id === playerId);
                      if (!player || activeMatch.absentPlayerIds.includes(player.id)) return null;
                      const selectedIds = activeMatch.selectedStarterPlayerIds.length
                        ? activeMatch.selectedStarterPlayerIds
                        : assignedPlayerIds.filter((id) => !activeMatch.absentPlayerIds.includes(id));
                      const selected = selectedIds.includes(player.id);
                      const name = player.nickname || player.firstName || player.lastName || 'Player';
                      return (
                        <Pressable
                          key={slot.id}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          onPress={() => {
                            const next = selected
                              ? selectedIds.filter((id) => id !== player.id)
                              : [...selectedIds, player.id];
                            updateCurrentMatch({ selectedStarterPlayerIds: next });
                          }}
                          style={[styles.rosterChip, { backgroundColor: selected ? colors.primary : colors.background, borderColor: colors.border }]}
                        >
                          <Text style={[styles.rosterChipText, { color: selected ? colors.primaryForeground : colors.foreground }]}>
                            {selected ? '✓ ' : ''}{name} · {slot.code}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => startGame(activeMatch.id)}
                    style={[styles.primaryButton, { backgroundColor: colors.primary, marginTop: 12 }]}
                    testID="gameday-start-game"
                  >
                    <Feather name="play" size={16} color={colors.primaryForeground} />
                    <Text style={[styles.actionText, { color: colors.primaryForeground }]}>Start game</Text>
                  </Pressable>
                </>
              ) : (
                <>
                  <View style={styles.actionButtons}>
                    {activeMatch.status === 'first-half' ? (
                      <Pressable onPress={() => setMatchStatus(activeMatch.id, 'halftime')} style={[styles.actionButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
                        <Text style={[styles.actionButtonText, { color: colors.foreground }]}>Half time</Text>
                      </Pressable>
                    ) : null}
                    {activeMatch.status === 'halftime' ? (
                      <Pressable onPress={() => setMatchStatus(activeMatch.id, 'second-half')} style={[styles.actionButton, { backgroundColor: colors.primary, borderColor: colors.primary }]}>
                        <Text style={[styles.actionButtonText, { color: colors.primaryForeground }]}>Start second half</Text>
                      </Pressable>
                    ) : null}
                    {activeMatch.status === 'second-half' ? (
                      <Pressable onPress={() => setMatchStatus(activeMatch.id, 'ended')} style={[styles.actionButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
                        <Text style={[styles.actionButtonText, { color: colors.foreground }]}>End game</Text>
                      </Pressable>
                    ) : null}
                  </View>
                  <Text style={[styles.fieldLabel, { color: colors.foreground }]}>On the field</Text>
                  {onField.map((entry) => {
                    const played = playerMinutes.get(entry.playerId) ?? 0;
                    return (
                      <Text key={entry.slotId} style={[styles.body, { color: colors.foreground }]}>
                        {entry.playerName} · {entry.positionCode} · {played} min
                      </Text>
                    );
                  })}
                  {activeMatch.status !== 'ended' ? (
                    <>
                      <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Substitute</Text>
                      <View style={styles.rosterChips}>
                        {onField.map((entry) => (
                          <Pressable key={`off-${entry.playerId}`} onPress={() => setSubOutId(entry.playerId)} style={[styles.rosterChip, { backgroundColor: subOutId === entry.playerId ? colors.primary : colors.background, borderColor: colors.border }]}>
                            <Text style={[styles.rosterChipText, { color: subOutId === entry.playerId ? colors.primaryForeground : colors.foreground }]}>− {entry.playerName}</Text>
                          </Pressable>
                        ))}
                      </View>
                      <View style={styles.rosterChips}>
                        {players.filter((player) => !onField.some((entry) => entry.playerId === player.id) && !activeMatch.absentPlayerIds.includes(player.id)).map((player) => (
                          <Pressable key={`in-${player.id}`} onPress={() => setSubInId(player.id)} style={[styles.rosterChip, { backgroundColor: subInId === player.id ? colors.primary : colors.background, borderColor: colors.border }]}>
                            <Text style={[styles.rosterChipText, { color: subInId === player.id ? colors.primaryForeground : colors.foreground }]}>+ {player.nickname || player.firstName || player.lastName}</Text>
                          </Pressable>
                        ))}
                      </View>
                      {subOutId && subInId ? (
                        <Pressable
                          onPress={() => {
                            recordSubstitution(activeMatch.id, subOutId, subInId);
                            setSubOutId(null);
                            setSubInId(null);
                          }}
                          style={[styles.primaryButton, { backgroundColor: colors.primary, marginTop: 8 }]}
                        >
                          <Text style={[styles.actionText, { color: colors.primaryForeground }]}>Record substitution at {currentMinute}′</Text>
                        </Pressable>
                      ) : null}
                    </>
                  ) : null}
                  {activeMatch.substitutions.map((sub) => (
                    <Text key={sub.id} style={[styles.body, { color: colors.mutedForeground }]}>
                      {sub.minute}′ · {sub.playerOffName} off, {sub.playerOnName} on
                    </Text>
                  ))}
                  <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Minutes played</Text>
                  {matchParticipants.map((participant) => (
                    <Text key={participant.id} style={[styles.body, { color: colors.mutedForeground }]}>
                      {participant.name} · {playerMinutes.get(participant.id) ?? 0} min
                    </Text>
                  ))}
                </>
              )}
            </View>

            {view === 'match' ? (
              <>
                <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <View style={styles.cardHeader}>
                    <View style={styles.flex}>
                      <Text style={[styles.cardTitle, { color: colors.foreground }]}>
                        {displayMatchName(activeMatch)}
                      </Text>
                      <Text style={[styles.body, { color: colors.mutedForeground }]}>
                        Game {activeMatch.gameNumber} · {activeTeamName}
                      </Text>
                    </View>
                    <Feather name="check-circle" size={17} color={colors.primary} />
                  </View>
                  <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Opponent team</Text>
                  <TextInput
                    value={activeMatch.opponentName}
                    onChangeText={(opponentName) => updateCurrentMatch({ opponentName })}
                    placeholder="Team name"
                    placeholderTextColor={colors.mutedForeground}
                    maxLength={72}
                    style={[styles.input, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background }]}
                    testID="gameday-opponent-name"
                  />
                  <View style={styles.fieldRow}>
                    <View style={styles.fieldColumn}>
                      <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Date</Text>
                      <TextInput
                        value={activeMatch.date}
                        onChangeText={(date) => updateCurrentMatch({ date })}
                        placeholder="YYYY-MM-DD"
                        placeholderTextColor={colors.mutedForeground}
                        maxLength={10}
                        autoCapitalize="none"
                        style={[styles.input, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background }]}
                        testID="gameday-date"
                      />
                    </View>
                    <View style={styles.fieldColumn}>
                      <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Time</Text>
                      <TextInput
                        value={activeMatch.time}
                        onChangeText={(time) => updateCurrentMatch({ time })}
                        placeholder="e.g. 5:30 PM"
                        placeholderTextColor={colors.mutedForeground}
                        maxLength={12}
                        style={[styles.input, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background }]}
                        testID="gameday-time"
                      />
                    </View>
                  </View>
                  <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Location</Text>
                  <TextInput
                    value={activeMatch.location}
                    onChangeText={(location) => updateCurrentMatch({ location })}
                    placeholder="Field or venue"
                    placeholderTextColor={colors.mutedForeground}
                    maxLength={120}
                    style={[styles.input, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background }]}
                    testID="gameday-location"
                  />
                </View>

                <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: formationExpanded }}
                    onPress={() => setFormationExpanded(!formationExpanded)}
                    style={styles.sectionToggle}
                    testID="gameday-formation-toggle"
                  >
                    <View style={styles.flex}>
                      <Text style={[styles.cardTitle, { color: colors.foreground }]}>Opponent formation</Text>
                      <Text style={[styles.body, { color: colors.mutedForeground }]}>
                        {activeMatch.opponentFormationId
                          ? formationDisplayName(activeMatch.opponentFormationId)
                          : 'Not selected'}
                      </Text>
                    </View>
                    <Feather name={formationExpanded ? 'chevron-up' : 'chevron-down'} size={20} color={colors.mutedForeground} />
                  </Pressable>
                  {formationExpanded ? (
                    <View style={styles.formationGrid}>
                      {formationOptions.map((formation) => {
                        const selected = formation.id === activeMatch.opponentFormationId;
                        return (
                          <Pressable
                            key={formation.id}
                            accessibilityRole="button"
                            accessibilityState={{ selected }}
                            onPress={() => {
                              updateCurrentMatch({ opponentFormationId: formation.id });
                              setFormationExpanded(false);
                            }}
                            style={[
                              styles.formationOption,
                              {
                                backgroundColor: selected ? colors.primary : colors.background,
                                borderColor: selected ? colors.primary : colors.border,
                              },
                            ]}
                            testID={`opponent-formation-${formation.id}`}
                          >
                            <Text style={[styles.formationText, { color: selected ? colors.primaryForeground : colors.foreground }]}>
                              {formation.name}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : null}
                </View>

                <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Text style={[styles.cardTitle, { color: colors.foreground }]}>Opponent roster</Text>
                  <Text style={[styles.body, { color: colors.mutedForeground }]}>
                    Optional. Add names or jersey numbers for game notes.
                  </Text>
                  <View style={styles.addRosterRow}>
                    <TextInput
                      value={opponentPlayerDraft}
                      onChangeText={setOpponentPlayerDraft}
                      placeholder="Player name or #"
                      placeholderTextColor={colors.mutedForeground}
                      maxLength={48}
                      returnKeyType="done"
                      onSubmitEditing={addOpponentPlayer}
                      style={[styles.input, styles.flex, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background }]}
                      testID="opponent-roster-input"
                    />
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Add opponent player"
                      onPress={addOpponentPlayer}
                      style={[styles.addButton, { backgroundColor: colors.secondary }]}
                      testID="opponent-roster-add"
                    >
                      <Feather name="plus" size={20} color={colors.primary} />
                    </Pressable>
                  </View>
                  {activeMatch.opponentRoster.length ? (
                    <View style={styles.rosterChips}>
                      {activeMatch.opponentRoster.map((name) => (
                        <View key={name} style={[styles.rosterChip, { backgroundColor: colors.background, borderColor: colors.border }]}>
                          <Text style={[styles.rosterChipText, { color: colors.foreground }]}>{name}</Text>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Remove ${name} from opponent roster`}
                            onPress={() => removeOpponentPlayer(name)}
                            hitSlop={7}
                          >
                            <Feather name="x" size={14} color={colors.mutedForeground} />
                          </Pressable>
                        </View>
                      ))}
                    </View>
                  ) : (
                    <Text style={[styles.emptyRoster, { color: colors.mutedForeground }]}>No opponent players added</Text>
                  )}
                </View>

                <Pressable
                  accessibilityRole="button"
                  onPress={removeCurrentMatch}
                  style={styles.deleteMatchButton}
                  testID="gameday-delete-match"
                >
                  <Feather name="trash-2" size={16} color={colors.destructive} />
                  <Text style={[styles.deleteText, { color: colors.destructive }]}>Delete game</Text>
                </Pressable>
              </>
            ) : (
              <>
              <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.cardTitle, { color: colors.foreground }]}>Opponent</Text>
                <Text style={[styles.body, { color: colors.mutedForeground }]}>
                  {activeMatch.opponentEvents.filter((event) => event.type === 'shot').length} shots · {activeMatch.opponentEvents.filter((event) => event.type === 'goal').length} goals
                </Text>
                <View style={styles.actionButtons}>
                  {(['shot', 'goal'] as const).map((type) => (
                    <Pressable
                      key={type}
                      accessibilityRole="button"
                      onPress={() => recordOpponentEvent(activeMatch.id, type)}
                      style={[styles.actionButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                      testID={`opponent-${type}`}
                    >
                      <Feather name={type === 'shot' ? 'target' : 'award'} size={16} color={colors.primary} />
                      <Text style={[styles.actionButtonText, { color: colors.foreground }]}>Opponent {type}</Text>
                    </Pressable>
                  ))}
                </View>
                {activeMatch.opponentEvents.map((event) => (
                  <Text key={event.id} style={[styles.body, { color: colors.mutedForeground }]}>
                    {event.minute}′ · Opponent {event.type}
                  </Text>
                ))}
              </View>
              <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.statsHeader}>
                  <View style={styles.flex}>
                    <Text style={[styles.cardTitle, { color: colors.foreground }]}>Goals scored</Text>
                    <Text style={[styles.body, { color: colors.mutedForeground }]}>
                      {activeTeamName} · {activeMatch.opponentName.trim() || 'Opponent'}
                    </Text>
                  </View>
                  <Text style={[styles.goalCount, { color: colors.primary }]}>{activeMatch.goals.length}</Text>
                </View>
                <Text style={[styles.statsNote, { color: colors.mutedForeground }]}>
                  Goals and positive moments for your team.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setGoalModalVisible(true)}
                  style={[styles.primaryButton, { backgroundColor: colors.primary }]}
                  testID="gameday-log-goal"
                >
                  <Feather name="plus" size={17} color={colors.primaryForeground} />
                  <Text style={[styles.actionText, { color: colors.primaryForeground }]}>Log a goal</Text>
                </Pressable>

                <Text style={[styles.subheading, { color: colors.foreground }]}>Add a match event</Text>
                <View style={styles.actionButtons}>
                  {MATCH_ACTION_OPTIONS.map((option) => (
                    <Pressable
                      key={option.id}
                      accessibilityRole="button"
                      onPress={() => setActionType(option.id)}
                      style={[styles.actionButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                      testID={`gameday-add-${option.id}`}
                    >
                      <Feather
                        name={option.id === 'good-pass' ? 'corner-up-right' : option.id === 'good-tackle' ? 'shield' : 'life-buoy'}
                        size={16}
                        color={colors.primary}
                      />
                      <Text style={[styles.actionButtonText, { color: colors.foreground }]}>{option.label}</Text>
                    </Pressable>
                  ))}
                </View>
                <View style={styles.actionSummary}>
                  {MATCH_ACTION_OPTIONS.map((option) => (
                    <View
                      key={option.id}
                      style={[styles.actionStat, { backgroundColor: colors.background, borderColor: colors.border }]}
                    >
                      <Text style={[styles.actionStatCount, { color: colors.primary }]}>{actionCounts[option.id]}</Text>
                      <Text style={[styles.actionStatLabel, { color: colors.mutedForeground }]}>{option.label}</Text>
                    </View>
                  ))}
                </View>

                {activeMatch.goals.length ? (
                  <>
                    <Text style={[styles.subheading, { color: colors.foreground }]}>Goal log</Text>
                    <View style={styles.goalList}>
                      {activeMatch.goals.map((goal, index) => {
                        const goalTypeLabel = GOAL_TYPE_OPTIONS.find((option) => option.id === goal.type)?.label ?? 'Goal';
                        return (
                          <View key={goal.id} style={[styles.goalRow, { borderColor: colors.border }]} testID={`gameday-goal-${goal.id}`}>
                            <View style={[styles.goalNumber, { backgroundColor: colors.secondary }]}>
                              <Text style={[styles.goalNumberText, { color: colors.primary }]}>{index + 1}</Text>
                            </View>
                            <View style={styles.flex}>
                              <Text style={[styles.goalScorer, { color: colors.foreground }]}>{goal.scorerName}</Text>
                              <Text style={[styles.body, { color: colors.mutedForeground }]}>
                                {goalTypeLabel}{goal.assisterName ? ` · Assist: ${goal.assisterName}` : ''}
                              </Text>
                              <Text style={[styles.eventMeta, { color: colors.mutedForeground }]}>
                                {eventTimestamp(goal.recordedAt)}
                              </Text>
                              {goal.notes ? (
                                <Text style={[styles.eventNotes, { color: colors.foreground }]}>{goal.notes}</Text>
                              ) : null}
                            </View>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={`Delete goal by ${goal.scorerName}`}
                              onPress={() => removeGoal(goal.id, goal.scorerName)}
                              hitSlop={8}
                              style={styles.goalDelete}
                              testID={`gameday-delete-goal-${goal.id}`}
                            >
                              <Feather name="trash-2" size={16} color={colors.mutedForeground} />
                            </Pressable>
                          </View>
                        );
                      })}
                    </View>
                  </>
                ) : (
                  <View style={[styles.emptyStats, { backgroundColor: colors.background }]}>
                    <Text style={[styles.body, { color: colors.mutedForeground }]}>
                      No goals logged yet. Use “Log a goal” to add a scorer, assist, and goal type.
                    </Text>
                  </View>
                )}

                {activeMatch.actions.length ? (
                  <>
                    <Text style={[styles.subheading, { color: colors.foreground }]}>Match events</Text>
                    <View style={styles.goalList}>
                      {[...activeMatch.actions]
                        .sort((first, second) => second.recordedAt.localeCompare(first.recordedAt))
                        .map((action) => {
                          const label = MATCH_ACTION_OPTIONS.find((option) => option.id === action.type)?.label ?? 'Event';
                          return (
                            <View
                              key={action.id}
                              style={[styles.goalRow, { borderColor: colors.border }]}
                              testID={`gameday-action-${action.id}`}
                            >
                              <View style={[styles.goalNumber, { backgroundColor: colors.secondary }]}>
                                <Feather
                                  name={action.type === 'good-pass' ? 'corner-up-right' : action.type === 'good-tackle' ? 'shield' : 'life-buoy'}
                                  size={15}
                                  color={colors.primary}
                                />
                              </View>
                              <View style={styles.flex}>
                                <Text style={[styles.goalScorer, { color: colors.foreground }]}>{label}</Text>
                                <Text style={[styles.body, { color: colors.mutedForeground }]}>{actionParticipants(action)}</Text>
                                <Text style={[styles.eventMeta, { color: colors.mutedForeground }]}>
                                  {eventTimestamp(action.recordedAt)}
                                </Text>
                                {action.notes ? (
                                  <Text style={[styles.eventNotes, { color: colors.foreground }]}>{action.notes}</Text>
                                ) : null}
                              </View>
                              <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={`Delete ${label.toLowerCase()} event`}
                                onPress={() => removeMatchAction(action.id, label)}
                                hitSlop={8}
                                style={styles.goalDelete}
                                testID={`gameday-delete-action-${action.id}`}
                              >
                                <Feather name="trash-2" size={16} color={colors.mutedForeground} />
                              </Pressable>
                            </View>
                          );
                        })}
                    </View>
                  </>
                ) : null}

                <View style={styles.breakdown}>
                  <Text style={[styles.subheading, { color: colors.foreground }]}>By scorer</Text>
                  {goalBreakdown.scorers.length ? goalBreakdown.scorers.map(([name, count]) => (
                    <View key={name} style={[styles.breakdownRow, { borderBottomColor: colors.border }]}>
                      <Text style={[styles.body, { color: colors.foreground }]}>{name}</Text>
                      <Text style={[styles.breakdownCount, { color: colors.primary }]}>{count}</Text>
                    </View>
                  )) : <Text style={[styles.body, { color: colors.mutedForeground }]}>No scorers yet</Text>}

                  <Text style={[styles.subheading, { color: colors.foreground, marginTop: 16 }]}>By assist</Text>
                  {goalBreakdown.assisters.length ? goalBreakdown.assisters.map(([name, count]) => (
                    <View key={name} style={[styles.breakdownRow, { borderBottomColor: colors.border }]}>
                      <Text style={[styles.body, { color: colors.foreground }]}>{name}</Text>
                      <Text style={[styles.breakdownCount, { color: colors.primary }]}>{count}</Text>
                    </View>
                  )) : <Text style={[styles.body, { color: colors.mutedForeground }]}>No assists yet</Text>}

                  <Text style={[styles.subheading, { color: colors.foreground, marginTop: 16 }]}>By goal type</Text>
                  <View style={styles.typeGrid}>
                    {GOAL_TYPE_OPTIONS.map((option) => (
                      <View key={option.id} style={[styles.typeCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
                        <Text style={[styles.body, { color: colors.mutedForeground }]}>{option.label}</Text>
                        <Text style={[styles.breakdownCount, { color: colors.foreground }]}>
                          {goalBreakdown.types.get(option.id) ?? 0}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              </View>
              </>
            )}
          </>
        ) : null}
      </KeyboardAwareScrollViewCompat>

      {activeMatch ? (
        <GoalEntryModal
          key={activeMatch.id}
          visible={goalModalVisible}
          players={eligiblePlayers}
          onClose={() => setGoalModalVisible(false)}
          onSave={(scorerId, assisterId, type, notes) => addGoal(activeMatch.id, scorerId, assisterId, type, notes)}
        />
      ) : null}
      {activeMatch ? (
        <MatchActionModal
          key={`action-${activeMatch.id}-${actionType ?? 'closed'}`}
          visible={actionType !== null}
          actionType={actionType ?? 'good-pass'}
          players={eligiblePlayers}
          onClose={() => setActionType(null)}
          onSave={(input) => addMatchAction(activeMatch.id, input)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: 16, gap: 14 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  sectionTitle: { fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.bold },
  newMatchButton: { minHeight: 40, borderRadius: 13, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 7 },
  actionText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
  matchList: { flexDirection: 'row', gap: 8, paddingVertical: 1 },
  matchChip: { minWidth: 116, maxWidth: 180, borderWidth: 1, borderRadius: 14, paddingVertical: 9, paddingHorizontal: 12 },
  matchChipTitle: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  matchChipDate: { fontSize: TEXT_SIZE.caption, marginTop: 2 },
  emptyCard: { alignItems: 'center', borderWidth: 1, borderRadius: 20, padding: 22, gap: 10 },
  card: { borderWidth: 1, borderRadius: 18, padding: 16, gap: 10 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
  cardTitle: { fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.bold },
  body: { fontSize: TEXT_SIZE.small, lineHeight: 19 },
  segment: { borderWidth: 1, borderRadius: 15, padding: 4, flexDirection: 'row', gap: 5 },
  segmentButton: { flex: 1, minHeight: 42, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  segmentText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
  fieldLabel: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold, marginTop: 3 },
  input: { minHeight: 44, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, fontSize: TEXT_SIZE.body },
  fieldRow: { flexDirection: 'row', gap: 10 },
  fieldColumn: { flex: 1, gap: 7 },
  sectionToggle: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  formationGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 5 },
  formationOption: { borderWidth: 1, borderRadius: 11, paddingHorizontal: 11, paddingVertical: 9 },
  formationText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  addRosterRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  addButton: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  rosterChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  rosterChip: { flexDirection: 'row', alignItems: 'center', gap: 7, borderWidth: 1, borderRadius: 30, paddingVertical: 6, paddingHorizontal: 10 },
  rosterChipText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.medium },
  emptyRoster: { fontSize: TEXT_SIZE.caption, marginTop: 2 },
  deleteMatchButton: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 4 },
  deleteText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  statsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  goalCount: { fontSize: 34, lineHeight: 40, fontWeight: TEXT_WEIGHT.bold },
  statsNote: { fontSize: TEXT_SIZE.caption, marginTop: -5 },
  primaryButton: { minHeight: 44, borderRadius: 13, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  actionButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actionButton: { flexGrow: 1, minWidth: '30%', minHeight: 42, borderWidth: 1, borderRadius: 12, paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  actionButtonText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  actionSummary: { flexDirection: 'row', gap: 8 },
  actionStat: { flex: 1, minHeight: 57, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, paddingVertical: 7 },
  actionStatCount: { fontSize: 18, lineHeight: 22, fontWeight: TEXT_WEIGHT.bold },
  actionStatLabel: { fontSize: TEXT_SIZE.caption, textAlign: 'center' },
  subheading: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold, marginTop: 16, marginBottom: 3 },
  goalList: { gap: 8 },
  goalRow: { minHeight: 58, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8, flexDirection: 'row', alignItems: 'center', gap: 10 },
  goalNumber: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  goalNumberText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  goalScorer: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  eventMeta: { fontSize: TEXT_SIZE.caption, lineHeight: 16, marginTop: 2 },
  eventNotes: { fontSize: TEXT_SIZE.caption, lineHeight: 17, marginTop: 4 },
  goalDelete: { width: 36, height: 40, alignItems: 'center', justifyContent: 'center' },
  emptyStats: { borderRadius: 12, padding: 12, marginTop: 8 },
  breakdown: { marginTop: 16 },
  breakdownRow: { minHeight: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth },
  breakdownCount: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  typeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  typeCard: { width: '31%', minHeight: 60, borderWidth: 1, borderRadius: 12, padding: 9, alignItems: 'center', justifyContent: 'center', gap: 3 },
});
