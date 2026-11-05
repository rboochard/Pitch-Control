import { useEffect, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { Modal, StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { PlayerMarker } from '@/components/KitColors';
import { PitchMarkings, PITCH_ASPECT_RATIO } from '@/components/PitchMarkings';
import { TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { getMatchOnField, type GameDayMatch, type MatchStarter } from '@/data/gameday';
import { formationDisplayName, FORMATIONS, type Formation, type Player } from '@/data/squad';
import { getMatchLineupHistory, snapshotSavedLineup, type MatchLineupEdit } from '@/data/matchLineups';
import type { SavedLineup } from '@/data/lineups';
import { useColors } from '@/hooks/useColors';
import { selectableCardPalette, submenuChoicePalette } from '@/components/submenuChoicePalette';
import { useSquad } from '@/store/SquadContext';
import { MatchLineupHistoryPitch } from './MatchLineupHistoryPitch';

type SubstitutionMode = 'current' | 'saved';
type StagedLineupEdit =
  | {
    kind: 'substitution';
    playerOffId: string;
    playerOnId: string;
    playerOffName: string;
    playerOnName: string;
    positionCode: string;
    previousField: MatchStarter[];
  }
  | {
    kind: 'position-swap';
    playerAId: string;
    playerBId: string;
    playerAName: string;
    playerBName: string;
    previousField: MatchStarter[];
  };
interface MatchSubstitutionModalProps {
  visible: boolean;
  match: GameDayMatch;
  players: Player[];
  savedLineups: SavedLineup[];
  seconds: number;
  initialMode?: SubstitutionMode;
  onClose: () => void;
  onSaveChanges: (edits: MatchLineupEdit[]) => string | null;
  onQueueSubstitutions: (changes: { playerOffId: string; playerOnId: string }[]) => string | null;
  onQueueSavedLineup: (lineupId: string) => string | null;
}

function playerDisplayName(player: Player): string {
  return player.nickname.trim() || player.firstName.trim() || player.lastName.trim() || 'Player';
}

function darkenHex(color: string, factor = 0.9): string {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return color;
  const channels = color.slice(1).match(/.{2}/g);
  if (!channels) return color;
  return `#${channels.map((channel) =>
    Math.round(Number.parseInt(channel, 16) * factor).toString(16).padStart(2, '0'),
  ).join('')}`;
}

export function MatchSubstitutionModal({
  visible,
  match,
  players,
  savedLineups,
  seconds,
  initialMode = 'current',
  onClose,
  onSaveChanges,
  onQueueSubstitutions,
  onQueueSavedLineup,
}: MatchSubstitutionModalProps) {
  const colors = useColors();
  const { displayKit: selectedKit, lineupDisplay, keeperAtTop, formation: teamFormation, darkMode } = useSquad();
  const displayKit = {
    outfield: darkenHex(selectedKit.outfield),
    keeper: darkenHex(selectedKit.keeper),
  };
  const baseField = getMatchOnField(match).filter((entry) => players.some((player) => player.id === entry.playerId));
  const [mode, setMode] = useState<SubstitutionMode>('current');
  const [draftField, setDraftField] = useState<MatchStarter[]>(baseField);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [staged, setStaged] = useState<StagedLineupEdit[]>([]);
  const [selectedLineupId, setSelectedLineupId] = useState<string | null>(null);
  const [issue, setIssue] = useState<string | null>(null);
  const currentFormationId = getMatchLineupHistory(match).at(-1)?.formationId ?? match.startingFormationId;
  const currentFormation = FORMATIONS.find((item) => item.id === currentFormationId) ?? teamFormation;
  const formationRows = keeperAtTop ? currentFormation.rows : [...currentFormation.rows].reverse();
  const visibleRows = formationRows.map((row) => ({
    ...row,
    slots: keeperAtTop ? [...row.slots].reverse() : [...row.slots],
  }));
  const displayedSlotIds = new Set(visibleRows.flatMap((row) => row.slots.map((slot) => slot.id)));
  const unmatched = draftField.filter((entry) => !displayedSlotIds.has(entry.slotId));
  const absentIds = new Set(match.absentPlayerIds);
  const availablePlayers = players.filter((player) => !absentIds.has(player.id));
  const onFieldIds = new Set(draftField.map((entry) => entry.playerId));
  const benchPlayers = availablePlayers.filter((player) => !onFieldIds.has(player.id));
  const selectedLineup = savedLineups.find((lineup) => lineup.id === selectedLineupId) ?? null;
  const selectedSnapshot = selectedLineup ? snapshotSavedLineup(selectedLineup, players) : null;
  const unavailableFromSaved = selectedSnapshot?.players.filter((entry) => absentIds.has(entry.playerId)) ?? [];
  const matchesCurrent = !!selectedSnapshot &&
    selectedSnapshot.formationId === currentFormationId &&
    selectedSnapshot.players.length === baseField.length &&
    selectedSnapshot.players.every((entry) => baseField.some((current) =>
      current.slotId === entry.slotId && current.playerId === entry.playerId));
  const queueingPlayerSubs = mode === 'current' && staged.length > 0 &&
    staged.every((edit) => edit.kind === 'substitution');

  useEffect(() => {
    if (visible) {
       setMode(initialMode);
      setDraftField(getMatchOnField(match).filter((entry) => players.some((player) => player.id === entry.playerId)));
      setSelectedPlayerId(null);
      setStaged([]);
      setSelectedLineupId(null);
      setIssue(null);
    }
  }, [visible, match.id, initialMode]);

  const handlePlayerTap = (playerId: string) => {
    if (!selectedPlayerId) {
      setSelectedPlayerId(playerId);
      setIssue(null);
      return;
    }
    if (selectedPlayerId === playerId) {
      setSelectedPlayerId(null);
      setIssue(null);
      return;
    }

    const firstPlayer = availablePlayers.find((player) => player.id === selectedPlayerId);
    const secondPlayer = availablePlayers.find((player) => player.id === playerId);
    const firstEntry = draftField.find((entry) => entry.playerId === selectedPlayerId);
    const secondEntry = draftField.find((entry) => entry.playerId === playerId);
    if (!firstPlayer || !secondPlayer) {
      setSelectedPlayerId(null);
      setIssue('Choose two available players from this roster.');
      return;
    }

    setIssue(null);
    const previousField = draftField.map((entry) => ({ ...entry }));
    if (firstEntry && secondEntry) {
      setStaged((current) => [...current, {
        kind: 'position-swap',
        playerAId: firstPlayer.id,
        playerBId: secondPlayer.id,
        playerAName: playerDisplayName(firstPlayer),
        playerBName: playerDisplayName(secondPlayer),
        previousField,
      }]);
      setDraftField((current) => current.map((entry) => entry.playerId === firstEntry.playerId
        ? { ...entry, slotId: secondEntry.slotId, positionCode: secondEntry.positionCode }
        : entry.playerId === secondEntry.playerId
          ? { ...entry, slotId: firstEntry.slotId, positionCode: firstEntry.positionCode }
          : entry));
    } else if (firstEntry || secondEntry) {
      const outgoing = firstEntry ?? secondEntry!;
      const incoming = firstEntry ? secondPlayer : firstPlayer;
      setStaged((current) => [...current, {
        kind: 'substitution',
        playerOffId: outgoing.playerId,
        playerOnId: incoming.id,
        playerOffName: outgoing.playerName,
        playerOnName: playerDisplayName(incoming),
        positionCode: outgoing.positionCode,
        previousField,
      }]);
      setDraftField((current) => current.map((entry) => entry.playerId === outgoing.playerId
        ? { ...entry, playerId: incoming.id, playerName: playerDisplayName(incoming) }
        : entry));
    } else {
      setIssue('Both players are on the bench. Choose a field player and a bench player, or two field players.');
    }
    setSelectedPlayerId(null);
  };

  const undoLast = () => {
    const last = staged[staged.length - 1];
    if (!last) return;
    setDraftField(last.previousField);
    setStaged((current) => current.slice(0, -1));
    setSelectedPlayerId(null);
    setIssue(null);
  };

  const save = () => {
    if (mode === 'saved') {
      if (!selectedLineup) {
        setIssue('Choose a saved lineup first.');
        return;
      }
      if (unavailableFromSaved.length) {
        setIssue(`Unavailable in this match: ${unavailableFromSaved.map((entry) => entry.playerName).join(', ')}.`);
        return;
      }
      if (matchesCurrent) {
        setIssue('This saved lineup is already on the field.');
        return;
      }
      const error = onQueueSavedLineup(selectedLineup.id);
      if (error) {
        setIssue(error);
        return;
      }
    } else {
      if (!staged.length) {
        setIssue('Add a substitution or position swap first.');
        return;
      }
      const substitutions = staged.filter((edit) => edit.kind === 'substitution');
      const positionSwaps = staged.filter((edit) => edit.kind === 'position-swap');
      if (substitutions.length && positionSwaps.length) {
        setIssue('Queue player substitutions separately from position swaps.');
        return;
      }
      const error = substitutions.length
        ? onQueueSubstitutions(substitutions.map((edit) => ({
            playerOffId: edit.playerOffId,
            playerOnId: edit.playerOnId,
          })))
        : onSaveChanges(positionSwaps.map((edit) => ({
            kind: edit.kind,
            playerAId: edit.playerAId,
            playerBId: edit.playerBId,
          })));
      if (error) {
        setIssue(error);
        return;
      }
    }
    onClose();
  };

  function renderFieldPlayer(entry: MatchStarter, slot?: Formation['rows'][number]['slots'][number]) {
    const player = players.find((candidate) => candidate.id === entry.playerId);
    if (!player) return null;
    const selected = selectedPlayerId === player.id;
    const name = playerDisplayName(player);
    return (
      <Pressable
        key={entry.slotId}
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${slot?.displayName || entry.positionCode}${selected ? ', selected' : ''}`}
        accessibilityState={{ selected }}
        onPress={() => {
          handlePlayerTap(player.id);
        }}
        style={({ pressed }) => [
          styles.player,
          slot ? {
            position: 'absolute',
            flex: 0,
            left: `${slot.x ?? 50}%`,
            top: `${keeperAtTop ? 100 - (slot.y ?? 50) : slot.y ?? 50}%`,
            width: 82,
            marginLeft: -41,
            zIndex: 2,
          } : null,
          { opacity: pressed ? 0.72 : 1 },
        ]}
        testID={`sub-out-${player.id}`}
      >
        <View style={[
          styles.markerWrap,
          selected ? { borderColor: colors.primary, backgroundColor: colors.primarySoft } : null,
        ]}>
          <PlayerMarker
            shape={lineupDisplay.markerShape}
            color={entry.positionCode === 'GK' ? displayKit.keeper : displayKit.outfield}
            number={lineupDisplay.number ? player.jerseyNumber : ''}
            size={38}
          />
          {selected ? (
            <View style={[styles.badge, { backgroundColor: colors.primary }]}>
              <Text style={[styles.badgeText, { color: colors.primaryForeground }]}>SEL</Text>
            </View>
          ) : null}
        </View>
        <Text numberOfLines={1} style={[styles.playerName, { color: colors.pitchText }]}>{name} · {slot?.displayName || entry.positionCode}</Text>
      </Pressable>
    );
  }

  function renderBenchPlayer(player: Player) {
    const selected = selectedPlayerId === player.id;
    const name = playerDisplayName(player);
    return (
      <Pressable
        key={player.id}
        accessibilityRole="button"
        accessibilityLabel={`${name}${selected ? ', selected' : ''}`}
        accessibilityState={{ selected }}
        onPress={() => handlePlayerTap(player.id)}
        style={({ pressed }) => [styles.player, { opacity: pressed ? 0.72 : 1 }]}
        testID={`sub-in-${player.id}`}
      >
        <View style={[
          styles.markerWrap,
          selected ? { borderColor: colors.primary, backgroundColor: colors.primarySoft } : null,
        ]}>
          <PlayerMarker
            shape={lineupDisplay.markerShape}
            color={displayKit.outfield}
            number={lineupDisplay.number ? player.jerseyNumber : ''}
            size={38}
          />
          {selected ? (
            <View style={[styles.badge, { backgroundColor: colors.primary }]}>
              <Text style={[styles.badgeText, { color: colors.primaryForeground }]}>SEL</Text>
            </View>
          ) : null}
        </View>
        <Text numberOfLines={1} style={[styles.playerName, { color: colors.foreground }]}>
          {name}
        </Text>
      </Pressable>
    );
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.overlay}>
        <View style={[styles.sheet, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <View style={styles.header}>
            <View style={styles.headerCopy}>
              <Text style={[styles.eyebrow, { color: colors.primary }]}>MATCH LINEUP</Text>
              <Text style={[styles.title, { color: colors.foreground }]}>{titleCaseHeader('Substitution')}</Text>
            </View>
            <View style={styles.headerActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={mode === 'saved' || queueingPlayerSubs
                  ? mode === 'saved' ? 'Queue saved lineup' : `Queue ${staged.length} substitutions`
                  : `Save ${staged.length} position changes`}
                disabled={mode === 'saved'
                  ? !selectedLineup || !!unavailableFromSaved.length || matchesCurrent
                  : !staged.length}
                onPress={save}
                style={[
                  styles.saveButton,
                  {
                    backgroundColor: colors.primary,
                    opacity: mode === 'saved'
                      ? selectedLineup && !unavailableFromSaved.length && !matchesCurrent ? 1 : 0.55
                      : staged.length ? 1 : 0.55,
                  },
                ]}
                testID="match-substitution-save"
              >
        <Text style={[styles.saveButtonText, { color: colors.primaryForeground }]}>
          {mode === 'saved' || queueingPlayerSubs ? 'Queue' : 'Save'}
        </Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Close substitution form" onPress={onClose} style={styles.closeButton}>
                <Feather name="x" size={22} color={colors.foreground} />
              </Pressable>
            </View>
          </View>
          <KeyboardAwareScrollViewCompat keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            <View style={styles.modeSwitch}>
              {([
                ['current', 'Sub players'],
                ['saved', 'Saved lineup'],
              ] as const).map(([nextMode, label]) => {
                const selected = mode === nextMode;
                const palette = submenuChoicePalette(colors, selected);
                return (
                  <Pressable
                    key={nextMode}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    disabled={nextMode === 'saved' && !savedLineups.length}
                    onPress={() => { setMode(nextMode); setSelectedPlayerId(null); setIssue(null); }}
                    style={[
                      styles.modeOption,
                      {
                        backgroundColor: palette.backgroundColor,
                        borderColor: palette.borderColor,
                        opacity: nextMode === 'saved' && !savedLineups.length ? 0.5 : 1,
                      },
                    ]}
                  >
                    <Text style={[styles.modeOptionText, { color: palette.textColor }]}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>

            {mode === 'current' ? (
              <>
                <Text style={[styles.instructions, { color: colors.mutedForeground }]}>
                  Tap a field player and a bench player to queue a substitution for the referee’s call. Position swaps are saved immediately.
                </Text>
                <View style={[
                  styles.pitch,
                  currentFormation.custom ? styles.customFormationPitch : null,
                  {
                    backgroundColor: darkMode ? darkenHex(colors.pitch) : colors.pitch,
                    borderColor: colors.pitchLine,
                  },
                ]}>
                  {currentFormation.custom ? (
                    <>
                      <PitchMarkings color={colors.pitchLine} testID="sub-custom-formation-markings" />
                      {currentFormation.rows.flatMap((row) => row.slots.map((slot) => {
                        const entry = draftField.find((candidate) => candidate.slotId === slot.id);
                        return entry ? renderFieldPlayer(entry, slot) : null;
                      }))}
                    </>
                  ) : visibleRows.map((row) => {
                    const entries = row.slots.flatMap((slot) => {
                      const entry = draftField.find((candidate) => candidate.slotId === slot.id);
                      return entry ? [entry] : [];
                    });
                    if (!entries.length) return null;
                    return (
                      <View key={row.label} style={styles.pitchRow}>
                        <View style={styles.pitchPlayers}>{entries.map((entry) => renderFieldPlayer(entry))}</View>
                      </View>
                    );
                  })}
                  {unmatched.length ? (
                    <View style={styles.pitchRow}>
                      <View style={styles.pitchPlayers}>{unmatched.map((entry) => renderFieldPlayer(entry))}</View>
                    </View>
                  ) : null}
                  {!draftField.length ? (
                    <Text style={[styles.hint, { color: colors.pitchText, padding: 12 }]}>No match lineup is on the field yet.</Text>
                  ) : null}
                </View>

                {selectedPlayerId ? (
                  <Text style={[styles.instructions, { color: colors.primary }]}>
                    Player selected · tap another player to swap.
                  </Text>
                ) : null}
                <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{titleCaseHeader(`Bench · ${benchPlayers.length}`)}</Text>
                {benchPlayers.length ? (
                  <View style={styles.pitchPlayers}>{benchPlayers.map(renderBenchPlayer)}</View>
                ) : (
                  <Text style={[styles.hint, { color: colors.mutedForeground }]}>No available players on the bench.</Text>
                )}

                {staged.length ? (
                  <View style={[styles.stagedCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <View style={styles.stagedHeading}>
                <Text style={[styles.sectionTitle, { color: colors.foreground, marginBottom: 0 }]}>{titleCaseHeader(`Pending · ${staged.length}`)}</Text>
                      <Pressable accessibilityRole="button" accessibilityLabel="Undo last lineup change" onPress={undoLast} style={styles.undoButton}>
                        <Feather name="rotate-ccw" size={14} color={colors.primary} />
                        <Text style={[styles.undoText, { color: colors.primary }]}>Undo last</Text>
                      </Pressable>
                    </View>
                    {staged.map((edit, index) => (
                      <View key={`${edit.kind}-${index}`} style={[styles.stagedRow, { borderTopColor: colors.border }]}>
                        <Text numberOfLines={1} style={[styles.stagedNames, { color: colors.foreground }]}>
                          {edit.kind === 'substitution'
                            ? `${edit.playerOffName} → ${edit.playerOnName}`
                            : `${edit.playerAName} ↔ ${edit.playerBName}`}
                        </Text>
                        <Text style={[styles.positionLabel, { color: colors.primary }]}>
                          {edit.kind === 'substitution' ? edit.positionCode : 'Swap positions'}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </>
            ) : (
              <>
                <Text style={[styles.instructions, { color: colors.mutedForeground }]}>
                  Preview a saved lineup, then queue it for this match. It will not change the field until you apply the plan.
                </Text>
                {savedLineups.length ? (
                  <View style={styles.savedLineups}>
                    {savedLineups.map((lineup) => {
                      const selected = selectedLineupId === lineup.id;
                      const palette = selectableCardPalette(colors, selected);
                      return (
                        <Pressable
                          key={lineup.id}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          onPress={() => { setSelectedLineupId(lineup.id); setIssue(null); }}
                          style={[
                            styles.savedLineupOption,
                            {
                              backgroundColor: palette.backgroundColor,
                              borderColor: palette.borderColor,
                            },
                          ]}
                          testID={`substitution-saved-lineup-${lineup.id}`}
                        >
                          <Text numberOfLines={2} style={[styles.savedLineupName, { color: colors.foreground }]}>{lineup.name}</Text>
                          <Text style={[styles.savedLineupMeta, { color: colors.mutedForeground }]}>
                            {formationDisplayName(lineup.formationId)} · {Object.values(lineup.assignments).filter(Boolean).length} players
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : (
                  <Text style={[styles.hint, { color: colors.mutedForeground }]}>Save a lineup on the Lineup page first.</Text>
                )}
                {selectedLineup ? (
                  <View style={[styles.previewSummary, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <Feather name={matchesCurrent ? 'check-circle' : 'users'} size={16} color={matchesCurrent ? colors.primary : colors.mutedForeground} />
                    <Text style={[styles.previewText, { color: colors.foreground }]}>
                      {matchesCurrent
                        ? 'This lineup is already on the field.'
                        : `${formationDisplayName(selectedSnapshot?.formationId ?? selectedLineup.formationId)} · ${selectedSnapshot?.players.length ?? 0} players`}
                    </Text>
                  </View>
                ) : null}
                {selectedSnapshot ? (
                  <MatchLineupHistoryPitch
                    snapshot={{ ...selectedSnapshot, id: `preview-${selectedLineupId}`, elapsedSeconds: seconds }}
                  />
                ) : null}
                {unavailableFromSaved.length ? (
                  <Text style={[styles.hint, { color: colors.destructive }]}>
                    Unavailable in this match: {unavailableFromSaved.map((entry) => entry.playerName).join(', ')}.
                  </Text>
                ) : null}
              </>
            )}
            {issue ? <Text accessibilityRole="alert" style={[styles.issue, { color: colors.destructive }]}>{issue}</Text> : null}
          </KeyboardAwareScrollViewCompat>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 14,
    backgroundColor: 'rgba(0,0,0,0.58)',
  },
  sheet: { width: '100%', maxWidth: 520, maxHeight: '90%', borderRadius: 24, borderWidth: 1, paddingTop: 12, paddingHorizontal: 16, paddingBottom: 12 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  headerCopy: { gap: 3 },
  eyebrow: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 1.3 },
  title: { fontSize: TEXT_SIZE.dialog, fontWeight: TEXT_WEIGHT.bold },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  saveButton: { minHeight: 38, minWidth: 60, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  saveButtonText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  closeButton: { minWidth: 40, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  content: { paddingTop: 10, paddingBottom: 8, gap: 8 },
  modeSwitch: { flexDirection: 'row', gap: 8 },
  modeOption: { flex: 1, minHeight: 38, borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  modeOptionText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  instructions: { fontSize: TEXT_SIZE.small, lineHeight: 18 },
  pitch: { borderWidth: 1, borderRadius: 16, overflow: 'hidden', paddingHorizontal: 5, paddingVertical: 3 },
  customFormationPitch: { aspectRatio: PITCH_ASPECT_RATIO, position: 'relative', paddingHorizontal: 0, paddingVertical: 0 },
  pitchRow: { minHeight: 52, justifyContent: 'center' },
  pitchPlayers: { flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'center', flexWrap: 'wrap', rowGap: 2 },
  player: { flex: 1, minWidth: 52, maxWidth: 82, minHeight: 52, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 1 },
  markerWrap: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -3, right: -8, borderRadius: 7, minWidth: 22, height: 14, paddingHorizontal: 2, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontSize: 7, fontWeight: TEXT_WEIGHT.bold, lineHeight: 9 },
  playerName: { maxWidth: '100%', fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold, textAlign: 'center', marginTop: -1 },
  sectionTitle: { fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.bold },
  stagedCard: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 7, gap: 5 },
  stagedHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  undoButton: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 28 },
  undoText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  stagedRow: { borderTopWidth: 1, paddingTop: 5, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  stagedNames: { flex: 1, fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  positionLabel: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  savedLineups: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  savedLineupOption: { width: '48.5%', minHeight: 62, borderWidth: 1, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 7, justifyContent: 'center', gap: 3 },
  savedLineupName: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  savedLineupMeta: { fontSize: TEXT_SIZE.caption },
  previewSummary: { minHeight: 38, borderWidth: 1, borderRadius: 10, paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', gap: 7 },
  previewText: { flex: 1, fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  hint: { fontSize: TEXT_SIZE.small, lineHeight: 18 },
  issue: { marginTop: 4, fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
});
