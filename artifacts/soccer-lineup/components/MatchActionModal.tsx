import { useEffect, useRef, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { getRestartRule, type ClubRestartRules } from '@/data/restartRules';
import type { TacticalAgeGroup } from '@/data/weightProfiles';
import { lineupPlayerName } from '@/data/lineupDisplay';
import {
  FOUL_INFRACTION_OPTIONS,
  FOUL_CATEGORY_OPTIONS,
  MATCH_ACTION_OPTIONS,
  CARD_RECIPIENT_OPTIONS,
  RESTART_OPTIONS,
  SAVE_STANCE_OPTIONS,
  SAVE_TYPE_OPTIONS,
  TACKLE_TYPE_OPTIONS,
  type CardRecipientType,
  type CardType,
  type FoulInfractionType,
  type MatchActionType,
  type NewMatchAction,
  type RestartType,
  type SaveType,
  type SaveStance,
  type TackleType,
} from '@/data/gameday';
import type { Player } from '@/data/squad';
import { FORMATIONS } from '@/data/squad';
import type { MatchStarter } from '@/data/gameday';
import { PlayerMarker } from '@/components/KitColors';
import { OutlinedText } from '@/components/OutlinedText';
import { EventChoiceMenu, type EventChoiceOption } from '@/components/EventChoiceMenu';
import { EventProgress } from '@/components/EventProgress';
import { EventSelectionSummary, type EventSelectionSummaryRow } from '@/components/EventSelectionSummary';
import { CoachRecipientChoices } from '@/components/CoachRecipientChoices';
import { submenuChoicePalette } from '@/components/submenuChoicePalette';
import { useSquad } from '@/store/SquadContext';
import { usePitchColors } from '@/hooks/usePitchColors';

type PlayerSort = 'name-asc' | 'name-desc' | 'number' | 'position';
const CARD_RECIPIENT_MENU_OPTIONS: EventChoiceOption[] = [
  { id: 'player', label: 'Player' },
  { id: 'coach', label: 'Coach' },
];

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
  forceShotOnTarget?: boolean;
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
  forceShotOnTarget = false,
  onClose,
  onSave,
}: MatchActionModalProps) {
  const colors = usePitchColors();
  const { displayKit: selectedKit, lineupDisplay, keeperAtTop, formation, darkMode, eventPlayerView } = useSquad();
  const displayKit = {
    outfield: darkenHex(selectedKit.outfield),
    keeper: darkenHex(selectedKit.keeper),
  };
  const [fromPlayerId, setFromPlayerId] = useState<string | null>(null);
  const [toPlayerId, setToPlayerId] = useState<string | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [shotOnTarget, setShotOnTarget] = useState<boolean | null>(null);
  const [infractionType, setInfractionType] = useState<FoulInfractionType | null>(null);
  const [expandedFoulCategory, setExpandedFoulCategory] = useState<string | null>(null);
  const [card, setCard] = useState<CardType | null>(null);
  const [cardRecipientType, setCardRecipientType] = useState<CardRecipientType | null>(null);
  const [expandedCardRecipient, setExpandedCardRecipient] = useState<'coach' | null>(null);
  const [expandedCardMenus, setExpandedCardMenus] = useState<Set<string>>(new Set());
  const [fouledPlayerName, setFouledPlayerName] = useState<string | null>(null);
  const [restartType, setRestartType] = useState<RestartType | null>(null);
  const [restartTakerName, setRestartTakerName] = useState<string | null>(null);
  const [restartTakerNumber, setRestartTakerNumber] = useState('');
  const [saveType, setSaveType] = useState<SaveType | null>(null);
  const [saveStances, setSaveStances] = useState<SaveStance[]>([]);
  const [tackleType, setTackleType] = useState<TackleType | null>(null);
  const [notes, setNotes] = useState('');
  const [otherDescription, setOtherDescription] = useState('');
  const [notesExpanded, setNotesExpanded] = useState(false);
  const [benchExpanded, setBenchExpanded] = useState(false);
  const [expandedPassPicker, setExpandedPassPicker] = useState<'from' | 'to' | null>(null);
  const [issue, setIssue] = useState<string | null>(null);
  const [playerSort, setPlayerSort] = useState<PlayerSort>('name-asc');
  const scrollRef = useRef<ScrollView>(null);
  const sectionYs = useRef<Record<string, number>>({});
  const actionOption = MATCH_ACTION_OPTIONS.find((option) => option.id === actionType);
  const actionLabel = actionOption?.label ?? 'Event';
  const actionDescription = actionOption && 'description' in actionOption ? actionOption.description : null;
  const defaultChoiceMenuId = actionType === 'shot' ? 'shot-target'
    : actionType === 'card' ? 'card-color'
      : actionType === 'foul' ? 'physical'
        : actionType === 'good-save' ? 'save-type'
          : actionType === 'good-tackle' ? 'tackle-type' : null;
  const toggleChoiceMenu = (id: string) => {
    if (actionType === 'card' && (id === 'card-color' || id === 'card-recipient')) {
      setExpandedCardMenus((current) => {
        const next = new Set(current);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
      return;
    }
    setExpandedFoulCategory((current) => current === id ? null : id);
  };
  const rememberSection = (id: string, y: number) => { sectionYs.current[id] = y; };
  const changeSelection = (id: string, menuId?: string) => {
    if (menuId) setExpandedFoulCategory(menuId);
    requestAnimationFrame(() => scrollRef.current?.scrollTo({
      y: Math.max(0, sectionYs.current[id] ?? 0),
      animated: true,
    }));
  };
  const renderChoiceMenu = (
    id: string,
    label: string,
    value: string | null,
    options: readonly EventChoiceOption[],
    onSelect: (optionId: string) => void,
    optional = false,
    placeholder = 'Choose',
  ) => (
    <EventChoiceMenu
      id={id}
      label={label}
      value={value}
      options={options}
      expanded={expandedFoulCategory === id || expandedCardMenus.has(id)}
      onToggle={toggleChoiceMenu}
      onSelect={(optionId) => {
        onSelect(optionId);
        const nextId = id === 'physical' || id === 'technical' || id === 'keeper'
          ? 'restart-awarded'
          : id === 'restart-awarded'
            ? opponentPlayers.length ? 'fouled-player' : 'foul-card'
            : id === 'fouled-player'
              ? 'restart-taker'
              : id === 'restart-taker'
                ? 'foul-card'
                : id === 'save-type'
                  ? 'save-stance'
                  : id === 'save-stance' || id === 'tackle-type'
                    ? 'player'
          : id === 'card-color'
            ? 'card-recipient'
            : id === 'foul-card'
              ? optionId === 'none' ? 'player' : 'foul-card-recipient'
              : id === 'card-recipient' || id === 'foul-card-recipient'
                ? optionId === 'player' ? 'player' : null
                : id;
        setExpandedFoulCategory(nextId);
        setIssue(null);
      }}
      optional={optional}
      placeholder={placeholder}
    />
  );

  useEffect(() => {
    if (visible) {
      setExpandedFoulCategory(defaultChoiceMenuId);
      setFromPlayerId(null);
      setToPlayerId(null);
      setPlayerId(initialPlayerId);
      setShotOnTarget(forceShotOnTarget ? true : null);
      setInfractionType(null);
      setCard(null);
      setCardRecipientType(actionType === 'card' ? 'player' : null);
      setExpandedCardRecipient(null);
      setExpandedCardMenus(actionType === 'card' ? new Set(['card-color', 'card-recipient']) : new Set());
      setFouledPlayerName(null);
      setRestartType(null);
      setRestartTakerName(null);
      setRestartTakerNumber('');
      setSaveType(null);
      setSaveStances([]);
      setTackleType(null);
      setNotes('');
      setOtherDescription('');
      setNotesExpanded(false);
      setBenchExpanded(false);
      setExpandedPassPicker(actionType === 'good-pass' ? 'from' : null);
      setIssue(null);
    }
  }, [visible, actionType, initialPlayerId, forceShotOnTarget]);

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
      {eventPlayerView === 'list' ? (
        <>
          <View style={styles.pickerSortRow}>
            {([
              ['name-asc', 'A–Z'],
              ['name-desc', 'Z–A'],
              ['number', '#'],
              ['position', 'Position'],
            ] as [PlayerSort, string][]).map(([sort, label]) => {
              const selected = playerSort === sort;
              const palette = submenuChoicePalette(colors, selected);
              return (
                <Pressable
                  key={sort}
                  accessibilityRole="button"
                  accessibilityLabel={sort === 'number' ? 'Sort by jersey number' : `Sort ${label}`}
                  accessibilityState={{ selected }}
                  onPress={() => setPlayerSort(sort)}
                  style={[styles.sortOption, { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor }]}
                >
                  <Text style={[styles.sortOptionText, { color: palette.textColor }]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.playerOptions}>
            {sortedPlayers.filter((player) => player.id !== excludeId).map((player) => {
              const selected = selectedId === player.id;
              const palette = submenuChoicePalette(colors, selected);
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
                      backgroundColor: palette.backgroundColor,
                      borderColor: palette.borderColor,
                    },
                  ]}
                  testID={`event-player-${player.id}`}
                >
                  <Text numberOfLines={2} style={[styles.playerOptionText, { color: palette.textColor }]}>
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
        testID={`event-player-${player.id}`}
      >
        <View style={[styles.markerWrap, selected ? { borderColor: colors.primary, backgroundColor: colors.primarySoft } : null]}>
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
      if (infractionType === 'other' && !otherDescription.trim()) {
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
      if (card && !cardRecipientType) {
        setIssue('Choose who received the card.');
        return;
      }
      const error = onSave({
        type: 'foul', playerId, infractionType, card,
        cardRecipientType: card ? cardRecipientType : null,
        fouledPlayerName,
        restartType, restartTakerName, restartTakerNumber,
        notes: [infractionType === 'other' ? otherDescription.trim() : '', notes.trim()].filter(Boolean).join(' · '),
      });
      if (error) {
        setIssue(error);
        return;
      }
    } else {
      if (!playerId && (actionType !== 'card' || cardRecipientType === 'player')) {
        setIssue(`Select the player for this ${actionLabel.toLowerCase()}.`);
        return;
      }
      if (actionType === 'card' && !card) {
        setIssue('Choose yellow or red.');
        return;
      }
      if (actionType === 'card' && !cardRecipientType) {
        setIssue('Choose whether the card was for a player, coach, or assistant coach.');
        return;
      }
      if (actionType === 'card' && cardRecipientType === 'player' && !playerId) {
        setIssue('Select the player who received the card.');
        return;
      }
      const error = actionType === 'shot'
        ? onSave({ type: 'shot', playerId: playerId!, onTarget: forceShotOnTarget ? true : shotOnTarget, notes })
        : actionType === 'card'
          ? onSave({
            type: 'card',
            playerId: cardRecipientType === 'player' ? playerId : null,
            card: card as CardType,
            cardRecipientType: cardRecipientType as CardRecipientType,
            notes,
          })
          : actionType === 'good-save'
          ? onSave({ type: 'good-save', playerId: playerId!, saveType, saveStances, notes })
          : actionType === 'good-tackle'
            ? onSave({ type: 'good-tackle', playerId: playerId!, tackleType, notes })
            : onSave({ type: 'interception', playerId: playerId!, notes });
      if (error) {
        setIssue(error);
        return;
      }
    }
    onClose();
  };

  const notesSection = (
    <View style={styles.notesSection}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: notesExpanded }}
        onPress={() => setNotesExpanded((expanded) => !expanded)}
        style={styles.notesToggle}
        testID="match-action-notes-toggle"
      >
        <Text style={[styles.notesLabel, { color: colors.mutedForeground }]}>Add a note · optional</Text>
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
  );
  const progressSteps = actionType === 'good-pass'
    ? ['From', 'To']
    : actionType === 'foul'
      ? ['Infraction', 'Restart', 'Player']
      : actionType === 'shot'
        ? ['Outcome', 'Player']
        : actionType === 'card'
          ? ['Card', 'Recipient', ...(cardRecipientType === 'player' ? ['Player'] : [])]
          : actionType === 'good-save'
            ? ['Save details', 'Keeper']
            : actionType === 'good-tackle'
              ? ['Tackle type', 'Player']
          : ['Player'];
  const progressIndex = actionType === 'good-pass'
    ? fromPlayerId ? 1 : 0
    : actionType === 'foul'
      ? !infractionType ? 0
        : expandedFoulCategory === 'restart-awarded' ? 1
          : opponentPlayers.length > 0 && (!fouledPlayerName || !restartTakerName) ? 1 : 2
      : actionType === 'shot'
        ? shotOnTarget === null ? 0 : 1
        : actionType === 'card'
          ? card === null ? 0 : !cardRecipientType ? 1 : cardRecipientType === 'player' ? 2 : 1
          : actionType === 'good-save'
            ? playerId ? 1 : 0
            : actionType === 'good-tackle'
              ? tackleType ? 1 : 0
          : 0;
  const playerDisplayName = (id: string | null) =>
    id ? players.find((player) => player.id === id)?.nickname.trim() ||
      players.find((player) => player.id === id)?.firstName.trim() ||
      players.find((player) => player.id === id)?.lastName.trim() || 'Player' : '';
  const selectedInfractionLabel = FOUL_INFRACTION_OPTIONS.find(({ id }) => id === infractionType)?.label;
  const selectedRestartLabel = RESTART_OPTIONS.find(({ id }) => id === restartType)?.label;
  const selectedSaveTypeLabel = SAVE_TYPE_OPTIONS.find(({ id }) => id === saveType)?.label;
  const selectedCardRecipientLabel = CARD_RECIPIENT_OPTIONS.find(({ id }) => id === cardRecipientType)?.label;
  const selectedSaveStanceLabel = SAVE_STANCE_OPTIONS.find(({ id }) => id === saveStances[0])?.label;
  const selectedTackleTypeLabel = TACKLE_TYPE_OPTIONS.find(({ id }) => id === tackleType)?.label;
  const change = (anchor: string, menu?: string) => () => changeSelection(anchor, menu);
  const showCoachRecipientChoices =
    (actionType === 'card' && (expandedCardRecipient === 'coach' || cardRecipientType === 'coach' || cardRecipientType === 'assistant-coach')) ||
    (actionType === 'foul' && !!card &&
      (expandedCardRecipient === 'coach' || cardRecipientType === 'coach' || cardRecipientType === 'assistant-coach'));
  const chooseCardRecipientOption = (value: string) => {
    if (value === 'player') {
      setCardRecipientType('player');
      setExpandedCardRecipient(null);
      return;
    }
    setCardRecipientType((current) => current === 'player' ? null : current);
    setExpandedCardRecipient('coach');
  };
  const chooseStaffRecipient = (recipientType: 'coach' | 'assistant-coach') => {
    setCardRecipientType(recipientType);
    setExpandedCardRecipient('coach');
    if (actionType === 'card') setPlayerId(null);
    setExpandedFoulCategory(null);
    setIssue(null);
  };
  const coachRecipientChoices = showCoachRecipientChoices ? (
    <CoachRecipientChoices selected={cardRecipientType} onSelect={chooseStaffRecipient} />
  ) : null;
  const openPassPicker = (side: 'from' | 'to') => {
    setExpandedPassPicker(side);
    changeSelection(side === 'from' ? 'pass-from' : 'pass-to');
  };
  const summaryRows: EventSelectionSummaryRow[] = actionType === 'good-pass'
    ? [
        { id: 'from', label: 'From', value: playerDisplayName(fromPlayerId) || 'Choose passer', complete: !!fromPlayerId, onChange: () => openPassPicker('from'), testID: 'event-change-from' },
        { id: 'to', label: 'To', value: playerDisplayName(toPlayerId) || 'Choose receiver', complete: !!toPlayerId, onChange: () => openPassPicker('to'), testID: 'event-change-to' },
      ]
    : actionType === 'foul'
      ? [
          { id: 'infraction', label: 'Foul / violation', value: selectedInfractionLabel ?? 'Choose violation', complete: !!infractionType, onChange: change('infraction', infractionType && infractionType !== 'other' ? FOUL_INFRACTION_OPTIONS.find(({ id }) => id === infractionType)?.category ?? undefined : undefined), testID: 'event-change-infraction' },
          ...(infractionType === 'other' ? [{ id: 'description', label: 'Description', value: otherDescription.trim() || 'Describe what happened', complete: !!otherDescription.trim(), onChange: change('other-description'), testID: 'event-change-description' }] : []),
          { id: 'restart', label: 'Restart awarded', value: selectedRestartLabel ?? 'Choose restart', complete: !!restartType, onChange: change('restart-awarded', 'restart-awarded'), testID: 'event-change-restart' },
          { id: 'card', label: 'Card', value: card ? card === 'yellow' ? 'Yellow card' : 'Red card' : 'No card', complete: true, optional: true, onChange: change('foul-card', 'foul-card'), testID: 'event-change-foul-card' },
          ...(card ? [
            { id: 'foul-card-recipient', label: 'Card recipient', value: selectedCardRecipientLabel ?? 'Choose recipient', complete: !!cardRecipientType, onChange: change('foul-card-recipient', 'foul-card-recipient'), testID: 'event-change-foul-card-recipient' },
          ] : []),
          ...(opponentPlayers.length ? [
            { id: 'fouled', label: 'Opponent fouled', value: fouledPlayerName ?? 'Choose player', complete: !!fouledPlayerName, onChange: change('fouled-player', 'fouled-player'), testID: 'event-change-fouled' },
            { id: 'restart-taker', label: 'Restart taker', value: restartTakerName ?? 'Choose player', complete: !!restartTakerName, onChange: change('restart-taker', 'restart-taker'), testID: 'event-change-restart-taker' },
          ] : [
            { id: 'restart-taker-number', label: 'Restart taker #', value: restartTakerNumber.trim() || 'Not entered', complete: !!restartTakerNumber.trim(), optional: true, onChange: change('restart-taker-number'), testID: 'event-change-restart-number' },
          ]),
          { id: 'player', label: 'Player who committed it', value: playerDisplayName(playerId) || 'Choose player', complete: !!playerId, onChange: change('player'), testID: 'event-change-player' },
        ]
      : [
          ...(actionType === 'shot' ? [
            {
              id: 'shot-target',
              label: 'Shot target',
              value: forceShotOnTarget ? 'On goal · paired save' : shotOnTarget === null ? 'Optional' : shotOnTarget ? 'On goal' : 'Off target',
              complete: true,
              optional: !forceShotOnTarget,
              ...(forceShotOnTarget ? {} : { onChange: change('shot-target', 'shot-target') }),
              testID: 'event-change-shot-target',
            },
          ] : []),
          ...(actionType === 'card' ? [
            { id: 'card-color', label: 'Card', value: card ? card === 'yellow' ? 'Yellow card' : 'Red card' : 'Choose card', complete: !!card, onChange: change('card-color', 'card-color'), testID: 'event-change-card-color' },
            { id: 'card-recipient', label: 'Card recipient', value: selectedCardRecipientLabel ?? 'Choose recipient', complete: !!cardRecipientType, onChange: change('card-recipient', 'card-recipient'), testID: 'event-change-card-recipient' },
            ...(cardRecipientType === 'player' ? [
              { id: 'player', label: 'Player carded', value: playerDisplayName(playerId) || 'Choose player', complete: !!playerId, onChange: change('player'), testID: 'event-change-player' },
            ] : []),
          ] : []),
          ...(actionType === 'good-save' ? [
            { id: 'save-type', label: 'Save technique', value: selectedSaveTypeLabel ?? 'Optional', complete: true, optional: true, onChange: change('save-type', 'save-type'), testID: 'event-change-save-type' },
            { id: 'save-stance', label: 'Stance / movement', value: selectedSaveStanceLabel ?? 'Optional', complete: true, optional: true, onChange: change('save-stance', 'save-stance'), testID: 'event-change-save-stance' },
          ] : []),
          ...(actionType === 'good-tackle' ? [
            { id: 'tackle-type', label: 'Tackle type', value: selectedTackleTypeLabel ?? 'Optional', complete: true, optional: true, onChange: change('tackle-type', 'tackle-type'), testID: 'event-change-tackle-type' },
          ] : []),
          ...(actionType !== 'card' ? [
            { id: 'player', label: actionType === 'good-save' ? 'Goalkeeper' : actionType === 'shot' ? 'Shooter' : actionType === 'interception' ? 'Interceptor' : 'Tackler', value: playerDisplayName(playerId) || (actionType === 'good-save' ? 'Choose goalkeeper' : 'Choose player'), complete: !!playerId, onChange: change('player'), testID: 'event-change-player' },
          ] : []),
        ];
  const formComplete = actionType === 'good-pass'
    ? !!fromPlayerId && !!toPlayerId
    : actionType === 'foul'
      ? !!infractionType && (infractionType !== 'other' || !!otherDescription.trim()) &&
        !!restartType && !!playerId &&
        (!card || !!cardRecipientType) &&
        (!opponentPlayers.length || (!!fouledPlayerName && !!restartTakerName))
      : actionType === 'card'
        ? !!card && !!cardRecipientType && (cardRecipientType !== 'player' || !!playerId)
        : !!playerId;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <View style={[styles.sheet, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <View style={styles.header}>
            <View style={styles.headerCopy}>
              <Text style={[styles.eyebrow, { color: colors.primary }]}>MATCH STATS</Text>
              <Text style={[styles.title, { color: colors.foreground }]}>{titleCaseHeader(actionLabel)}</Text>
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
          <EventProgress title={actionLabel} steps={progressSteps} activeIndex={progressIndex} />
          {actionDescription ? (
            <Text style={[styles.hint, { color: colors.mutedForeground }]}>{actionDescription}</Text>
          ) : null}
          <KeyboardAwareScrollViewCompat
            ref={scrollRef}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
          >
            <EventSelectionSummary rows={summaryRows} />
            {actionType === 'good-pass' ? (
              <>
                <View onLayout={(event) => rememberSection('pass-from', event.nativeEvent.layout.y)}>
                  {expandedPassPicker === 'from' ? (
                    <>
                      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{titleCaseHeader('From player')}</Text>
                      {players.length ? choices(fromPlayerId, (id) => {
                        setFromPlayerId(id);
                        setExpandedPassPicker('to');
                      }, toPlayerId) : (
                        <Text style={[styles.hint, { color: colors.mutedForeground }]}>Add players to this team’s roster first.</Text>
                      )}
                    </>
                  ) : null}
                </View>
                <View onLayout={(event) => rememberSection('pass-to', event.nativeEvent.layout.y)}>
                  {expandedPassPicker === 'to' ? (
                    <>
                      <Text style={[styles.sectionTitle, { color: colors.foreground, marginTop: 12 }]}>{titleCaseHeader('To player')}</Text>
                      {players.length ? choices(toPlayerId, (id) => {
                        setToPlayerId(id);
                        setExpandedPassPicker(null);
                      }, fromPlayerId) : null}
                    </>
                  ) : null}
                </View>
              </>
            ) : (
              <>
                {actionType === 'foul' ? (
                  <>
                    <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{titleCaseHeader('Foul or violation')}</Text>
                    <View style={styles.foulCategoryList} onLayout={(event) => rememberSection('infraction', event.nativeEvent.layout.y)}>
                      {FOUL_CATEGORY_OPTIONS.map((category) => {
                        const options = FOUL_INFRACTION_OPTIONS.filter((option) => option.category === category.id);
                        const selectedInfraction = options.find((option) => option.id === infractionType);
                        return renderChoiceMenu(
                          category.id,
                          category.label,
                          selectedInfraction?.id ?? null,
                          options.map((option) => ({ id: option.id, label: option.label, hint: option.description })),
                          (optionId) => {
                            if (infractionType !== optionId) setCard(null);
                            setInfractionType(optionId as FoulInfractionType);
                            setRestartType(getRestartRule(clubRestartRules, clubId, ageGroup, optionId as FoulInfractionType));
                          },
                          false,
                          selectedInfraction?.label ?? `${options.length} choices`,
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
                        style={[styles.foulCategoryHeader, { backgroundColor: colors.secondary, borderColor: colors.primarySoft }]}
                        testID="event-choice-other-option"
                      >
                        <View style={styles.foulCategoryCopy}>
                          <Text style={[styles.foulCategoryTitle, { color: colors.foreground }]}>Other</Text>
                          <Text style={[styles.foulCategoryDescription, { color: colors.mutedForeground }]}>Describe an unlisted foul or infraction</Text>
                        </View>
                        {infractionType === 'other'
                          ? <Feather name="check" size={16} color={colors.primary} />
                          : <Feather name="edit-3" size={17} color={colors.mutedForeground} />}
                      </Pressable>
                    </View>
                    {infractionType === 'other' ? (
                      <>
                        <View onLayout={(event) => rememberSection('other-description', event.nativeEvent.layout.y)}>
                          <Text style={[styles.sectionTitle, { color: colors.foreground, marginTop: 12 }]}>{titleCaseHeader('Description (required)')}</Text>
                          <TextInput
                            value={otherDescription}
                            onChangeText={setOtherDescription}
                            placeholder="What happened?"
                            placeholderTextColor={colors.mutedForeground}
                            maxLength={240}
                            style={[styles.notesInput, { minHeight: 56, color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
                            testID="event-other-description"
                          />
                        </View>
                      </>
                    ) : null}
                  </>
                ) : null}
                {actionType === 'foul' && infractionType ? (
                  <>
                    <View onLayout={(event) => rememberSection('foul-card', event.nativeEvent.layout.y)}>
                      {renderChoiceMenu(
                        'foul-card',
                        'Card',
                        card ?? 'none',
                        [
                          { id: 'none', label: 'No card' },
                          { id: 'yellow', label: 'Yellow' },
                          { id: 'red', label: 'Red' },
                        ],
                        (value) => {
                          const nextCard = value === 'none' ? null : value as CardType;
                          setCard(nextCard);
                          setCardRecipientType((current) => nextCard ? current ?? 'player' : null);
                        },
                        true,
                      )}
                    </View>
                    {card ? (
                      <View onLayout={(event) => rememberSection('foul-card-recipient', event.nativeEvent.layout.y)}>
                        {renderChoiceMenu(
                          'foul-card-recipient',
                          'Card recipient',
                          cardRecipientType === 'player' ? 'player' :
                            cardRecipientType === 'coach' || cardRecipientType === 'assistant-coach' || expandedCardRecipient === 'coach' ? 'coach' : null,
                          CARD_RECIPIENT_MENU_OPTIONS,
                          chooseCardRecipientOption,
                          false,
                          selectedCardRecipientLabel ?? (expandedCardRecipient === 'coach' ? 'Choose a coach' : 'Choose recipient'),
                        )}
                        {coachRecipientChoices}
                      </View>
                    ) : null}
                    {opponentPlayers.length ? (
                      <View onLayout={(event) => rememberSection('fouled-player', event.nativeEvent.layout.y)}>
                        {renderChoiceMenu(
                          'fouled-player',
                          'Who was fouled?',
                          fouledPlayerName,
                          opponentPlayers.map((name) => ({ id: name, label: name })),
                          setFouledPlayerName,
                        )}
                      </View>
                    ) : <Text style={[styles.hint, { color: colors.mutedForeground }]}>Opponent roster not entered.</Text>}
                    <View onLayout={(event) => rememberSection('restart-awarded', event.nativeEvent.layout.y)}>
                      {renderChoiceMenu(
                        'restart-awarded',
                        'Restart awarded',
                        restartType,
                        RESTART_OPTIONS,
                        (value) => setRestartType(value as RestartType),
                      )}
                    </View>
                    {opponentPlayers.length ? (
                      <View onLayout={(event) => rememberSection('restart-taker', event.nativeEvent.layout.y)}>
                        {renderChoiceMenu(
                          'restart-taker',
                          'Who will take it?',
                          restartTakerName,
                          opponentPlayers.map((name) => ({ id: name, label: name })),
                          (name) => { setRestartTakerName(name); setRestartTakerNumber(''); },
                        )}
                      </View>
                    ) : (
                      <View onLayout={(event) => rememberSection('restart-taker-number', event.nativeEvent.layout.y)}>
                        <TextInput
                          value={restartTakerNumber}
                          onChangeText={setRestartTakerNumber}
                          keyboardType="number-pad"
                          placeholder="Player number (optional)"
                          placeholderTextColor={colors.mutedForeground}
                          style={[styles.notesInput, { minHeight: 44, color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
                        />
                      </View>
                    )}
                  </>
                ) : null}
                {actionType === 'shot' && !forceShotOnTarget ? (
                  <View onLayout={(event) => rememberSection('shot-target', event.nativeEvent.layout.y)}>
                    {renderChoiceMenu(
                      'shot-target',
                      'Was it on goal?',
                      shotOnTarget === null ? null : shotOnTarget ? 'on' : 'off',
                      [
                        { id: 'on', label: 'On goal' },
                        { id: 'off', label: 'Off target' },
                      ],
                      (value) => setShotOnTarget((current) => current === (value === 'on') ? null : value === 'on'),
                      true,
                      'Optional',
                    )}
                  </View>
                ) : null}
                {actionType === 'good-save' ? (
                  <>
                    <View onLayout={(event) => rememberSection('save-type', event.nativeEvent.layout.y)}>
                      {renderChoiceMenu(
                        'save-type',
                        'Save technique',
                        saveType,
                        SAVE_TYPE_OPTIONS,
                        (value) => setSaveType((current) => current === value ? null : value as SaveType),
                        true,
                        'Optional',
                      )}
                    </View>
                    <View onLayout={(event) => rememberSection('save-tags', event.nativeEvent.layout.y)}>
                      {renderChoiceMenu(
                        'save-stance',
                        'Stance / movement',
                        saveStances[0] ?? null,
                        SAVE_STANCE_OPTIONS,
                        (value) => setSaveStances((current) =>
                          current[0] === value ? [] : [value as SaveStance]),
                        true,
                        'Optional',
                      )}
                    </View>
                  </>
                ) : null}
                {actionType === 'good-tackle' ? (
                  <View onLayout={(event) => rememberSection('tackle-type', event.nativeEvent.layout.y)}>
                    {renderChoiceMenu(
                      'tackle-type',
                      'Tackle type',
                      tackleType,
                      TACKLE_TYPE_OPTIONS,
                      (value) => setTackleType((current) => current === value ? null : value as TackleType),
                      true,
                      'Optional',
                    )}
                  </View>
                ) : null}
                {actionType === 'card' ? (
                  <View onLayout={(event) => rememberSection('card-color', event.nativeEvent.layout.y)}>
                    {renderChoiceMenu(
                      'card-color',
                      'Card color',
                      card,
                      [
                        { id: 'yellow', label: 'Yellow' },
                        { id: 'red', label: 'Red' },
                      ],
                      (value) => setCard(value as CardType),
                    )}
                  </View>
                ) : null}
                {actionType === 'card' ? (
                  <View onLayout={(event) => rememberSection('card-recipient', event.nativeEvent.layout.y)}>
                    {renderChoiceMenu(
                      'card-recipient',
                      'Card recipient',
                      cardRecipientType === 'player' ? 'player' :
                        cardRecipientType === 'coach' || cardRecipientType === 'assistant-coach' || expandedCardRecipient === 'coach' ? 'coach' : null,
                      CARD_RECIPIENT_MENU_OPTIONS,
                      chooseCardRecipientOption,
                      false,
                      selectedCardRecipientLabel ?? (expandedCardRecipient === 'coach' ? 'Choose a coach' : 'Choose recipient'),
                    )}
                    {coachRecipientChoices}
                  </View>
                ) : null}
                {actionType === 'foul' && infractionType ? (
                  <>
                    <View onLayout={(event) => rememberSection('player', event.nativeEvent.layout.y)}>
                      <Text style={[styles.sectionTitle, { color: colors.foreground, marginTop: 20 }]}>{titleCaseHeader('Who committed it?')}</Text>
                      {players.length ? choices(playerId, setPlayerId) : (
                        <Text style={[styles.hint, { color: colors.mutedForeground }]}>Add players to this team’s roster first.</Text>
                      )}
                    </View>
                  </>
                ) : null}
                {actionType !== 'foul' && (actionType !== 'card' || cardRecipientType === 'player') ? (
                  <>
                    <View onLayout={(event) => rememberSection('player', event.nativeEvent.layout.y)}>
                      <Text style={[styles.sectionTitle, { color: colors.foreground, marginTop: 20 }]}>
                        {titleCaseHeader(actionType === 'good-save' ? 'Who made the save?' :
                          actionType === 'shot' ? 'Who took the shot?' :
                          actionType === 'card' ? 'Who received the card?' :
                          actionType === 'interception' ? 'Who made the interception?' : 'Who made the tackle?')}
                      </Text>
                      {players.length ? choices(playerId, setPlayerId) : (
                        <Text style={[styles.hint, { color: colors.mutedForeground }]}>Add players to this team’s roster first.</Text>
                      )}
                    </View>
                  </>
                ) : null}
              </>
            )}
            {formComplete ? notesSection : null}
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
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 14,
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
  },
  sheet: { width: '100%', maxWidth: 520, maxHeight: '90%', borderRadius: 24, borderWidth: 1, paddingTop: 12, paddingHorizontal: 16, paddingBottom: 12 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  headerSave: { minHeight: 38, minWidth: 54, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  headerSaveText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
  headerCopy: { gap: 3 },
  eyebrow: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 1.3 },
  title: { fontSize: TEXT_SIZE.dialog, fontWeight: TEXT_WEIGHT.bold },
  iconButton: { minWidth: 40, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  content: { paddingTop: 10, paddingBottom: 8 },
  sectionTitle: { fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.bold, marginBottom: 6 },
  notesLabel: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  foulCategoryList: { gap: 8 },
  foulCategoryHeader: { minHeight: 42, borderWidth: 1, borderRadius: 10, paddingHorizontal: 11, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  foulCategoryCopy: { flex: 1, gap: 2 },
  foulCategoryTitle: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  foulCategoryDescription: { fontSize: TEXT_SIZE.caption, lineHeight: 17 },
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
  playerOption: { width: '31.5%', height: 48, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 5, borderRadius: 10, borderWidth: 1 },
  playerOptionText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold, textAlign: 'center', lineHeight: 17 },
  notesInput: { minHeight: 58, borderWidth: 1, borderRadius: 12, padding: 9, fontSize: TEXT_SIZE.body },
  notesSection: { marginTop: 8, marginBottom: 2 },
  notesToggle: { minHeight: 30, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 2, paddingHorizontal: 2 },
  hint: { fontSize: TEXT_SIZE.small, lineHeight: 18 },
  issue: { marginTop: 12, fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
});
