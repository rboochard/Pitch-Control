import { useEffect, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { Modal, StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { getRestartRule, type ClubRestartRules } from '@/data/restartRules';
import type { TacticalAgeGroup } from '@/data/weightProfiles';
import { lineupPlayerName } from '@/data/lineupDisplay';
import {
  FOUL_INFRACTION_OPTIONS,
  FOUL_CATEGORY_OPTIONS,
  MATCH_ACTION_OPTIONS,
  RESTART_OPTIONS,
  type CardType,
  type FoulInfractionType,
  type FoulCategoryType,
  type MatchActionType,
  type NewMatchAction,
  type RestartType,
} from '@/data/gameday';
import type { Player } from '@/data/squad';
import { FORMATIONS } from '@/data/squad';
import type { MatchStarter } from '@/data/gameday';
import { PlayerMarker } from '@/components/KitColors';
import { useSquad } from '@/store/SquadContext';
import { useColors } from '@/hooks/useColors';

type PlayerSort = 'name-asc' | 'name-desc' | 'number' | 'position';
type PlayerView = 'list' | 'formation';

interface MatchActionModalProps {
  visible: boolean;
  actionType: MatchActionType;
  players: Player[];
  onFieldPlayers?: MatchStarter[];
  matchFormationId?: string | null;
  opponentPlayers?: string[];
  clubId?: string | null;
  ageGroup?: TacticalAgeGroup | null;
  clubRestartRules?: ClubRestartRules;
  initialPlayerId?: string | null;
  onClose: () => void;
  onSave: (action: NewMatchAction) => string | null;
}

function playerLabel(player: Player): string {
  const name = player.nickname.trim() || player.firstName.trim() || player.lastName.trim() || 'Unnamed player';
  return player.jerseyNumber.trim() ? `#${player.jerseyNumber.trim()} ${name}` : name;
}

function darkenHex(color: string, factor = 0.9): string {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return color;
  const channels = color.slice(1).match(/.{2}/g);
  if (!channels) return color;
  return `#${channels.map((channel) =>
    Math.round(Number.parseInt(channel, 16) * factor).toString(16).padStart(2, '0'),
  ).join('')}`;
}

export function MatchActionModal({
  visible,
  actionType,
  players,
  onFieldPlayers = [],
  matchFormationId = null,
  opponentPlayers = [],
  clubId = null,
  ageGroup = null,
  clubRestartRules = {},
  initialPlayerId = null,
  onClose,
  onSave,
}: MatchActionModalProps) {
  const colors = useColors();
  const { kit, lineupDisplay, keeperAtTop, formation, darkMode, eventPlayerView } = useSquad();
  const displayKit = {
    outfield: darkenHex(kit.outfield),
    keeper: darkenHex(kit.keeper),
  };
  const [fromPlayerId, setFromPlayerId] = useState<string | null>(null);
  const [toPlayerId, setToPlayerId] = useState<string | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [shotOnTarget, setShotOnTarget] = useState<boolean | null>(null);
  const [infractionType, setInfractionType] = useState<FoulInfractionType | null>(null);
  const [expandedFoulCategory, setExpandedFoulCategory] = useState<FoulCategoryType | null>(null);
  const [card, setCard] = useState<CardType | null>(null);
  const [fouledPlayerName, setFouledPlayerName] = useState<string | null>(null);
  const [restartType, setRestartType] = useState<RestartType | null>(null);
  const [restartTakerName, setRestartTakerName] = useState<string | null>(null);
  const [restartTakerNumber, setRestartTakerNumber] = useState('');
  const [spectacular, setSpectacular] = useState(false);
  const [diving, setDiving] = useState(false);
  const [notes, setNotes] = useState('');
  const [notesExpanded, setNotesExpanded] = useState(false);
  const [benchExpanded, setBenchExpanded] = useState(false);
  const [issue, setIssue] = useState<string | null>(null);
  const [playerSort, setPlayerSort] = useState<PlayerSort>('name-asc');
  const [playerView, setPlayerView] = useState<PlayerView>(eventPlayerView);
  const actionLabel = MATCH_ACTION_OPTIONS.find((option) => option.id === actionType)?.label ?? 'Event';

  useEffect(() => {
    if (visible) {
      setPlayerView(eventPlayerView);
      setFromPlayerId(null);
      setToPlayerId(null);
      setPlayerId(initialPlayerId);
      setShotOnTarget(null);
      setInfractionType(null);
      setExpandedFoulCategory(null);
      setCard(null);
      setFouledPlayerName(null);
      setRestartType(null);
      setRestartTakerName(null);
      setRestartTakerNumber('');
      setSpectacular(false);
      setDiving(false);
      setNotes('');
      setNotesExpanded(false);
      setBenchExpanded(false);
      setIssue(null);
    }
  }, [visible, actionType, initialPlayerId, eventPlayerView]);

  const playerName = (player: Player) =>
    player.nickname.trim() || player.firstName.trim() || player.lastName.trim() || 'Unnamed player';
  const compareByName = (a: Player, b: Player) => playerName(a).localeCompare(playerName(b));
  const sortedPlayers = [...players].sort((a, b) => {
    if (playerSort === 'name-desc') return compareByName(b, a);
    if (playerSort === 'number') {
      const aNumber = Number.parseInt(a.jerseyNumber, 10);
      const bNumber = Number.parseInt(b.jerseyNumber, 10);
      const numberOrder = (Number.isFinite(aNumber) ? aNumber : Number.MAX_SAFE_INTEGER) -
        (Number.isFinite(bNumber) ? bNumber : Number.MAX_SAFE_INTEGER);
      return numberOrder || compareByName(a, b);
    }
    if (playerSort === 'position') {
      const order = new Map(onFieldPlayers.map((starter, index) => [starter.playerId, index]));
      return (order.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (order.get(b.id) ?? Number.MAX_SAFE_INTEGER) ||
        compareByName(a, b);
    }
    return compareByName(a, b);
  });
  const onFieldIds = new Set(onFieldPlayers.map((starter) => starter.playerId));
  const startersBySlot = new Map(onFieldPlayers.map((starter) => [starter.slotId, starter]));
  const matchFormation = FORMATIONS.find((candidate) => candidate.id === matchFormationId) ?? FORMATIONS.find((candidate) => {
    const slots = candidate.rows.flatMap((row) => row.slots);
    return slots.length === onFieldPlayers.length &&
      slots.every((slot) => startersBySlot.get(slot.id)?.positionCode === slot.code);
  });
  const displayedFormation = matchFormation ?? formation;
  const formationRows = keeperAtTop ? displayedFormation.rows : [...displayedFormation.rows].reverse();
  const visibleFormationRows = formationRows.map((row) => ({
    ...row,
    slots: keeperAtTop ? [...row.slots].reverse() : row.slots,
  }));
  const displayedSlotIds = new Set(visibleFormationRows.flatMap((row) => row.slots.map((slot) => slot.id)));
  const unmatchedOnField = onFieldPlayers.filter((starter) => !displayedSlotIds.has(starter.slotId));
  const choices = (
    selectedId: string | null,
    onSelect: (id: string) => void,
    excludeId: string | null = null,
  ) => {
    const benchPlayers = sortedPlayers.filter((player) => !onFieldIds.has(player.id) && player.id !== excludeId);
    return (
    <View>
      <View style={styles.pickerToolbar}>
        {(['list', 'formation'] as const).map((view) => {
          const selected = playerView === view;
          return (
            <Pressable
              key={view}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => setPlayerView(view)}
              style={[styles.pickerMode, { backgroundColor: selected ? colors.primary : colors.card, borderColor: selected ? colors.primary : colors.border }]}
            >
              <Text style={[styles.pickerModeText, { color: selected ? colors.primaryForeground : colors.foreground }]}>
                {view === 'list' ? 'List' : 'Formation'}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {playerView === 'list' ? (
        <>
          <View style={styles.pickerSortRow}>
            {([
              ['name-asc', 'A–Z'],
              ['name-desc', 'Z–A'],
              ['number', '#'],
              ['position', 'Position'],
            ] as [PlayerSort, string][]).map(([sort, label]) => {
              const selected = playerSort === sort;
              return (
                <Pressable
                  key={sort}
                  accessibilityRole="button"
                  accessibilityLabel={sort === 'number' ? 'Sort by jersey number' : `Sort ${label}`}
                  accessibilityState={{ selected }}
                  onPress={() => setPlayerSort(sort)}
                  style={[styles.sortOption, { backgroundColor: selected ? colors.secondary : 'transparent', borderColor: selected ? colors.primary : colors.border }]}
                >
                  <Text style={[styles.sortOptionText, { color: selected ? colors.primary : colors.foreground }]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.playerOptions}>
            {sortedPlayers.filter((player) => player.id !== excludeId).map((player) => {
              const selected = selectedId === player.id;
              return (
                <Pressable
                  key={player.id}
                  accessibilityRole="button"
                  accessibilityLabel={playerLabel(player)}
                  accessibilityState={{ selected }}
                  onPress={() => {
                    onSelect(player.id);
                    setIssue(null);
                  }}
                  style={[
                    styles.playerOption,
                    {
                      backgroundColor: selected ? colors.primary : colors.card,
                      borderColor: selected ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text numberOfLines={2} style={[styles.playerOptionText, { color: selected ? colors.primaryForeground : colors.foreground }]}>
                    {playerLabel(player)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </>
      ) : (
        <>
          <View style={[styles.formationPitch, {
            backgroundColor: darkMode ? darkenHex(colors.pitch) : colors.pitch,
            borderColor: colors.pitchLine,
          }]}>
          {visibleFormationRows.map((row) => {
            const groupStarters = row.slots.flatMap((slot) => {
              const starter = onFieldPlayers.find((candidate) => candidate.slotId === slot.id);
              return starter ? [starter] : [];
            });
            const groupPlayers = groupStarters
              .map((starter) => ({ starter, player: players.find((player) => player.id === starter.playerId) }))
              .filter((item): item is { starter: MatchStarter; player: Player } =>
                !!item.player && item.player.id !== excludeId);
            if (!groupPlayers.length) return null;
            return (
              <View key={row.label} style={styles.formationLine}>
                <View style={styles.formationLinePlayers}>
                  {groupPlayers.map(({ player, starter }) =>
                    renderFormationPlayer(player, starter.positionCode, selectedId, onSelect))}
                </View>
              </View>
            );
          })}
          {unmatchedOnField.length ? (
            <View style={styles.formationLine}>
              <View style={styles.formationLinePlayers}>
                {unmatchedOnField.map((starter) => {
                  const player = players.find((candidate) => candidate.id === starter.playerId);
                  return player && player.id !== excludeId
                    ? renderFormationPlayer(player, starter.positionCode, selectedId, onSelect)
                    : null;
                })}
              </View>
            </View>
          ) : null}
          {!onFieldPlayers.length ? (
            <Text style={[styles.hint, { color: colors.pitchText, padding: 12 }]}>Set a starting lineup for this match to see player positions here.</Text>
          ) : null}
          </View>
          {benchPlayers.length ? (
            <View style={[styles.formationGroup, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: benchExpanded }}
                accessibilityLabel={`Bench, ${benchPlayers.length} players`}
                onPress={() => setBenchExpanded((expanded) => !expanded)}
                style={styles.formationGroupHeader}
                testID="event-picker-bench-toggle"
              >
                <Text style={[styles.formationGroupLabel, { color: colors.mutedForeground }]}>Bench · {benchPlayers.length}</Text>
                <Feather name={benchExpanded ? 'chevron-up' : 'chevron-down'} size={16} color={colors.mutedForeground} />
              </Pressable>
              {benchExpanded ? (
                <View style={styles.formationLinePlayers}>
                  {benchPlayers.map((player) => renderFormationPlayer(player, null, selectedId, onSelect))}
                </View>
              ) : null}
            </View>
          ) : null}
        </>
      )}
    </View>
  );
  };

  function renderFormationPlayer(player: Player, positionCode: string | null, selectedId: string | null, onSelect: (id: string) => void) {
    const selected = selectedId === player.id;
    const name = lineupPlayerName(player, lineupDisplay) || player.nickname.trim() || player.firstName.trim() || 'Player';
    return (
      <Pressable
        key={player.id}
        accessibilityRole="button"
        accessibilityLabel={`${playerLabel(player)}${positionCode ? `, ${positionCode}` : ', bench'}`}
        accessibilityState={{ selected }}
        onPress={() => { onSelect(player.id); setIssue(null); }}
        style={({ pressed }) => [styles.formationPlayer, { opacity: pressed ? 0.72 : 1 }]}
      >
        <View style={[styles.markerWrap, selected ? { borderColor: colors.primary, backgroundColor: colors.secondary } : null]}>
          <PlayerMarker
            shape={lineupDisplay.markerShape}
            color={positionCode === 'GK' ? displayKit.keeper : displayKit.outfield}
            number={lineupDisplay.number ? player.jerseyNumber : ''}
            size={46}
          />
        </View>
        <Text numberOfLines={1} style={[styles.formationPlayerName, { color: positionCode ? colors.pitchText : colors.foreground }]}>
          {positionCode ? `${name} · ${positionCode}` : name}
        </Text>
      </Pressable>
    );
  }

  const save = () => {
    if (actionType === 'good-pass') {
      if (!fromPlayerId || !toPlayerId) {
        setIssue('Select who made the pass and who received it.');
        return;
      }
      if (fromPlayerId === toPlayerId) {
        setIssue('The passer and receiver must be different players.');
        return;
      }
      const error = onSave({ type: 'good-pass', fromPlayerId, toPlayerId, notes });
      if (error) {
        setIssue(error);
        return;
      }
    } else if (actionType === 'foul') {
      if (!infractionType) {
        setIssue('Choose the foul or infraction.');
        return;
      }
      if (infractionType === 'other' && !notes.trim()) {
        setIssue('Describe the other foul or infraction.');
        return;
      }
      if (!playerId) {
        setIssue('Select the player involved.');
        return;
      }
      if (!restartType || (opponentPlayers.length > 0 && (!fouledPlayerName || !restartTakerName))) {
        setIssue('Choose the awarded restart and its taker.');
        return;
      }
      const error = onSave({
        type: 'foul', playerId, infractionType, card, fouledPlayerName,
        restartType, restartTakerName, restartTakerNumber, notes,
      });
      if (error) {
        setIssue(error);
        return;
      }
    } else {
      if (!playerId) {
        setIssue(`Select the player for this ${actionLabel.toLowerCase()}.`);
        return;
      }
      const error = actionType === 'shot'
        ? onSave({ type: 'shot', playerId, onTarget: shotOnTarget, notes })
        : actionType === 'card'
          ? onSave({ type: 'card', playerId, card, notes })
          : actionType === 'good-save'
          ? onSave({ type: 'good-save', playerId, spectacular, diving, notes })
          : onSave({ type: actionType, playerId, notes });
      if (error) {
        setIssue(error);
        return;
      }
    }
    onClose();
  };

  const notesSection = !(actionType === 'foul' && infractionType === 'other') ? (
    <View style={styles.notesSection}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: notesExpanded }}
        onPress={() => setNotesExpanded((expanded) => !expanded)}
        style={styles.notesToggle}
        testID="match-action-notes-toggle"
      >
        <Text style={[styles.sectionTitle, { color: colors.foreground, marginBottom: 0 }]}>Notes (optional)</Text>
        <Feather name={notesExpanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.mutedForeground} />
      </Pressable>
      {notesExpanded ? (
        <TextInput
          value={notes}
          onChangeText={setNotes}
          placeholder="Add a detail about the play"
          placeholderTextColor={colors.mutedForeground}
          maxLength={240}
          multiline
          numberOfLines={3}
          textAlignVertical="top"
          style={[styles.notesInput, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
          testID="match-action-notes"
        />
      ) : null}
    </View>
  ) : null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <View style={[styles.sheet, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <View style={styles.header}>
            <View style={styles.headerCopy}>
              <Text style={[styles.eyebrow, { color: colors.primary }]}>MATCH STATS</Text>
              <Text style={[styles.title, { color: colors.foreground }]}>{actionLabel}</Text>
            </View>
            <View style={styles.headerActions}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Add ${actionLabel.toLowerCase()}`}
                onPress={save} style={[styles.headerSave, { backgroundColor: colors.primary }]} testID="match-action-add">
                <Text style={[styles.headerSaveText, { color: colors.primaryForeground }]}>Add</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Close event form" onPress={onClose}
                style={styles.iconButton} testID="match-action-close">
                <Feather name="x" size={22} color={colors.foreground} />
              </Pressable>
            </View>
          </View>
          <KeyboardAwareScrollViewCompat
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
          >
            {actionType === 'good-pass' ? (
              <>
                {notesSection}
                <Text style={[styles.sectionTitle, { color: colors.foreground }]}>From player</Text>
                {players.length ? choices(fromPlayerId, setFromPlayerId, toPlayerId) : (
                  <Text style={[styles.hint, { color: colors.mutedForeground }]}>Add players to this team’s roster first.</Text>
                )}
                <Text style={[styles.sectionTitle, { color: colors.foreground, marginTop: 12 }]}>To player</Text>
                {players.length ? choices(toPlayerId, setToPlayerId, fromPlayerId) : null}
              </>
            ) : (
              <>
                {actionType === 'foul' ? (
                  <>
                    <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Foul or infraction</Text>
                    <View style={styles.foulCategoryList}>
                      {FOUL_CATEGORY_OPTIONS.map((category) => {
                        const expanded = expandedFoulCategory === category.id;
                        const options = FOUL_INFRACTION_OPTIONS.filter((option) => option.category === category.id);
                        return (
                          <View key={category.id} style={styles.foulCategorySection}>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityState={{ expanded }}
                              onPress={() => setExpandedFoulCategory(expanded ? null : category.id)}
                              style={[styles.foulCategoryHeader, { backgroundColor: expanded ? colors.primary : colors.card, borderColor: expanded ? colors.primary : colors.border }]}
                            >
                              <View style={styles.foulCategoryCopy}>
                                <Text style={[styles.foulCategoryTitle, { color: expanded ? colors.primaryForeground : colors.foreground }]}>{category.label}</Text>
                                <Text style={[styles.foulCategoryDescription, { color: expanded ? colors.primaryForeground : colors.mutedForeground }]}>{category.description} · {options.length}</Text>
                              </View>
                              <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={expanded ? colors.primaryForeground : colors.mutedForeground} />
                            </Pressable>
                            {expanded ? (
                              <View style={styles.foulOptionList}>
                                {options.map((option) => (
                                  <Pressable
                                    key={option.id}
                                    accessibilityRole="button"
                                    accessibilityHint={option.description}
                                    accessibilityState={{ selected: infractionType === option.id }}
                                    onPress={() => {
                                      if (infractionType !== option.id) setCard(null);
                                      setInfractionType(option.id);
                                      setRestartType(getRestartRule(clubRestartRules, clubId, ageGroup, option.id));
                                      setIssue(null);
                                    }}
                                    style={[styles.foulOption, { backgroundColor: infractionType === option.id ? colors.primary : colors.card, borderColor: infractionType === option.id ? colors.primary : colors.border }]}
                                  >
                                    <Text style={[styles.infractionTitle, { color: infractionType === option.id ? colors.primaryForeground : colors.foreground }]}>{option.label}</Text>
                                  </Pressable>
                                ))}
                              </View>
                            ) : null}
                          </View>
                        );
                      })}
                      <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ selected: infractionType === 'other' }}
                        onPress={() => {
                          setExpandedFoulCategory(null);
                          setInfractionType('other');
                          setRestartType(getRestartRule(clubRestartRules, clubId, ageGroup, 'other'));
                          setIssue(null);
                        }}
                        style={[styles.foulCategoryHeader, { backgroundColor: infractionType === 'other' ? colors.primary : colors.card, borderColor: infractionType === 'other' ? colors.primary : colors.border }]}
                      >
                        <View style={styles.foulCategoryCopy}>
                          <Text style={[styles.foulCategoryTitle, { color: infractionType === 'other' ? colors.primaryForeground : colors.foreground }]}>Other</Text>
                          <Text style={[styles.foulCategoryDescription, { color: infractionType === 'other' ? colors.primaryForeground : colors.mutedForeground }]}>Describe an unlisted foul or infraction</Text>
                        </View>
                        <Feather name="edit-3" size={17} color={infractionType === 'other' ? colors.primaryForeground : colors.mutedForeground} />
                      </Pressable>
                    </View>
                    {infractionType === 'other' ? (
                      <>
                        <Text style={[styles.sectionTitle, { color: colors.foreground, marginTop: 12 }]}>Description (required)</Text>
                        <TextInput
                          value={notes}
                          onChangeText={setNotes}
                          placeholder="What happened?"
                          placeholderTextColor={colors.mutedForeground}
                          maxLength={240}
                          style={[styles.notesInput, { minHeight: 56, color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
                        />
                      </>
                    ) : null}
                  </>
                ) : null}
                {actionType === 'foul' && infractionType ? (
                  <>
                    <Text style={[styles.sectionTitle, { color: colors.foreground, marginTop: 20 }]}>Card (optional)</Text>
                    <View style={styles.playerOptions}>
                      {[{ value: null, label: 'No card' }, { value: 'yellow', label: 'Yellow' }, { value: 'red', label: 'Red' }].map(({ value, label }) => {
                        const selected = card === value;
                        return (
                          <Pressable
                            key={label}
                            accessibilityRole="button"
                            accessibilityState={{ selected }}
                            onPress={() => { setCard(value as CardType | null); setIssue(null); }}
                            style={[styles.playerOption, {
                              backgroundColor: selected ? colors.primary : colors.card,
                              borderColor: selected ? colors.primary : colors.border,
                            }]}
                          >
                            <Text style={[styles.playerOptionText, { color: selected ? colors.primaryForeground : colors.foreground }]}>{label}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                    <Text style={[styles.sectionTitle, { color: colors.foreground, marginTop: 20 }]}>Who was fouled?</Text>
                    {opponentPlayers.length ? (
                      <View style={styles.playerOptions}>
                        {opponentPlayers.map((name) => (
                          <Pressable
                            key={`fouled-${name}`}
                            accessibilityRole="button"
                            accessibilityState={{ selected: fouledPlayerName === name }}
                            onPress={() => setFouledPlayerName(name)}
                            style={[styles.playerOption, { backgroundColor: fouledPlayerName === name ? colors.primary : colors.card, borderColor: fouledPlayerName === name ? colors.primary : colors.border }]}
                          >
                            <Text style={[styles.playerOptionText, { color: fouledPlayerName === name ? colors.primaryForeground : colors.foreground }]}>{name}</Text>
                          </Pressable>
                        ))}
                      </View>
                    ) : <Text style={[styles.hint, { color: colors.mutedForeground }]}>Opponent roster not entered.</Text>}
                    <Text style={[styles.sectionTitle, { color: colors.foreground, marginTop: 20 }]}>Restart awarded</Text>
                    <View style={styles.playerOptions}>
                      {RESTART_OPTIONS.map((option) => (
                        <Pressable
                          key={option.id}
                          accessibilityRole="button"
                          accessibilityState={{ selected: restartType === option.id }}
                          onPress={() => setRestartType(option.id)}
                          style={[styles.playerOption, { backgroundColor: restartType === option.id ? colors.primary : colors.card, borderColor: restartType === option.id ? colors.primary : colors.border }]}
                        >
                          <Text style={[styles.playerOptionText, { color: restartType === option.id ? colors.primaryForeground : colors.foreground }]}>{option.label}</Text>
                        </Pressable>
                      ))}
                    </View>
                    <Text style={[styles.sectionTitle, { color: colors.foreground, marginTop: 20 }]}>Who will take it?</Text>
                    {opponentPlayers.length ? (
                      <View style={styles.playerOptions}>
                        {opponentPlayers.map((name) => (
                          <Pressable
                            key={`restart-${name}`}
                            accessibilityRole="button"
                            accessibilityState={{ selected: restartTakerName === name }}
                            onPress={() => { setRestartTakerName(name); setRestartTakerNumber(''); }}
                            style={[styles.playerOption, { backgroundColor: restartTakerName === name ? colors.primary : colors.card, borderColor: restartTakerName === name ? colors.primary : colors.border }]}
                          >
                            <Text style={[styles.playerOptionText, { color: restartTakerName === name ? colors.primaryForeground : colors.foreground }]}>{name}</Text>
                          </Pressable>
                        ))}
                      </View>
                    ) : (
                      <TextInput
                        value={restartTakerNumber}
                        onChangeText={setRestartTakerNumber}
                        keyboardType="number-pad"
                        placeholder="Player number (optional)"
                        placeholderTextColor={colors.mutedForeground}
                        style={[styles.notesInput, { minHeight: 44, color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
                      />
                    )}
                  </>
                ) : null}
                {actionType === 'shot' ? (
                  <>
                    <Text style={[styles.sectionTitle, { color: colors.foreground, marginTop: 20 }]}>Was it on goal?</Text>
                    <View style={styles.playerOptions}>
                      {[{ value: true, label: 'On goal' }, { value: false, label: 'Off target' }].map(({ value, label }) => {
                        const selected = shotOnTarget === value;
                        return (
                          <Pressable
                            key={label}
                            accessibilityRole="button"
                            accessibilityState={{ selected }}
                            onPress={() => { setShotOnTarget(value); setIssue(null); }}
                            style={[styles.playerOption, {
                              backgroundColor: selected ? colors.primary : colors.card,
                              borderColor: selected ? colors.primary : colors.border,
                            }]}
                          >
                            <Text style={[styles.playerOptionText, { color: selected ? colors.primaryForeground : colors.foreground }]}>
                              {label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </>
                ) : null}
                {actionType === 'good-save' ? (
                  <View style={styles.saveTags}>
                    {[
                      { value: spectacular, set: setSpectacular, label: 'Spectacular' },
                      { value: diving, set: setDiving, label: 'Diving' },
                    ].map((tag) => (
                      <Pressable
                        key={tag.label}
                        accessibilityRole="button"
                        accessibilityState={{ selected: tag.value }}
                        onPress={() => tag.set(!tag.value)}
                        style={[styles.playerOption, {
                          backgroundColor: tag.value ? colors.primary : colors.card,
                          borderColor: tag.value ? colors.primary : colors.border,
                        }]}
                      >
                        <Text style={[styles.playerOptionText, { color: tag.value ? colors.primaryForeground : colors.foreground }]}>{tag.label}</Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
                {actionType === 'card' ? (
                  <>
                    <Text style={[styles.sectionTitle, { color: colors.foreground, marginTop: 16 }]}>Card (optional)</Text>
                    <View style={styles.playerOptions}>
                      {[{ value: 'yellow', label: 'Yellow' }, { value: 'red', label: 'Red' }].map(({ value, label }) => {
                        const selected = card === value;
                        return (
                          <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected }}
                            onPress={() => setCard(selected ? null : value as CardType)}
                            style={[styles.playerOption, { backgroundColor: selected ? colors.primary : colors.card, borderColor: selected ? colors.primary : colors.border }]}>
                            <Text style={[styles.playerOptionText, { color: selected ? colors.primaryForeground : colors.foreground }]}>{label}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </>
                ) : null}
                {notesSection}
                {actionType === 'foul' && infractionType ? (
                  <>
                    <Text style={[styles.sectionTitle, { color: colors.foreground, marginTop: 20 }]}>Who committed it?</Text>
                    {players.length ? choices(playerId, setPlayerId) : (
                      <Text style={[styles.hint, { color: colors.mutedForeground }]}>Add players to this team’s roster first.</Text>
                    )}
                  </>
                ) : null}
                {actionType !== 'foul' ? (
                  <>
                    <Text style={[styles.sectionTitle, { color: colors.foreground, marginTop: 20 }]}>
                      {actionType === 'good-save' ? 'Who made the save?' :
                        actionType === 'shot' ? 'Who took the shot?' :
                        actionType === 'card' ? 'Who received the card?' :
                        actionType === 'interception' ? 'Who made the interception?' : 'Who made the tackle?'}
                    </Text>
                    {players.length ? choices(playerId, setPlayerId) : (
                      <Text style={[styles.hint, { color: colors.mutedForeground }]}>Add players to this team’s roster first.</Text>
                    )}
                  </>
                ) : null}
              </>
            )}
            {issue ? (
              <Text accessibilityRole="alert" style={[styles.issue, { color: colors.destructive }]}>{issue}</Text>
            ) : null}
          </KeyboardAwareScrollViewCompat>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0, 0, 0, 0.58)' },
  sheet: { maxHeight: '94%', borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, paddingTop: 12, paddingHorizontal: 16, paddingBottom: 12 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  headerSave: { minHeight: 38, minWidth: 54, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  headerSaveText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  headerCopy: { gap: 3 },
  eyebrow: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 1.3 },
  title: { fontSize: 22, fontWeight: TEXT_WEIGHT.bold },
  iconButton: { minWidth: 40, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  content: { paddingTop: 10, paddingBottom: 8 },
  sectionTitle: { fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.bold, marginBottom: 6 },
  foulCategoryList: { gap: 8 },
  foulCategorySection: { gap: 6 },
  foulCategoryHeader: { minHeight: 58, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  foulCategoryCopy: { flex: 1, gap: 2 },
  foulCategoryTitle: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  foulCategoryDescription: { fontSize: TEXT_SIZE.caption, lineHeight: 17 },
  foulOptionList: { paddingLeft: 12, gap: 6 },
  foulOption: { minHeight: 46, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center' },
  infractionTitle: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  pickerToolbar: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  pickerMode: { flex: 1, minHeight: 38, borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  pickerModeText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  pickerSortRow: { flexDirection: 'row', gap: 6, marginBottom: 8 },
  sortOption: { flex: 1, minHeight: 34, borderWidth: 1, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  sortOptionText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  formationPitch: { borderWidth: 1, borderRadius: 16, overflow: 'hidden', paddingHorizontal: 5, paddingVertical: 3, marginTop: 2, marginBottom: 8 },
  formationLine: { minHeight: 54, justifyContent: 'center' },
  formationLinePlayers: { flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'center', flexWrap: 'wrap', rowGap: 2 },
  formationPlayer: { flex: 1, minWidth: 52, maxWidth: 82, minHeight: 51, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 1 },
  markerWrap: { width: 42, height: 42, borderRadius: 21, borderWidth: 2, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  formationPlayerName: { maxWidth: '100%', fontSize: 9, fontWeight: TEXT_WEIGHT.semibold, textAlign: 'center', marginTop: -1 },
  formationGroup: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 6, paddingVertical: 3, marginBottom: 3, gap: 2 },
  formationGroupHeader: { minHeight: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 3 },
  formationGroupLabel: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 0.5 },
  playerOptions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  saveTags: { flexDirection: 'row', gap: 8, marginTop: 12 },
  playerOption: { width: '31.5%', height: 48, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 5, borderRadius: 10, borderWidth: 1 },
  playerOptionText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold, textAlign: 'center', lineHeight: 17 },
  notesInput: { minHeight: 58, borderWidth: 1, borderRadius: 12, padding: 9, fontSize: TEXT_SIZE.body },
  notesSection: { marginTop: 10, marginBottom: 2 },
  notesToggle: { minHeight: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 3 },
  hint: { fontSize: TEXT_SIZE.small, lineHeight: 18 },
  issue: { marginTop: 12, fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
});
