import React, { type Dispatch, type RefObject, type SetStateAction } from 'react';
import { Feather } from '@expo/vector-icons';
import { Modal, ScrollView, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { CoachRecipientChoices } from '@/components/CoachRecipientChoices';
import { EventChoiceMenu, type EventChoiceOption } from '@/components/EventChoiceMenu';
import { FoulInfractionMenu } from '@/components/FoulInfractionMenu';
import { EventProgress } from '@/components/EventProgress';
import { EventSelectionSummary, type EventSelectionSummaryRow } from '@/components/EventSelectionSummary';
import { PlayerMarker } from '@/components/KitColors';
import { PitchMarkings } from '@/components/PitchMarkings';
import { submenuTogglePalette } from '@/components/submenuChoicePalette';
import {
  CARD_RECIPIENT_OPTIONS,
  FOUL_INFRACTION_OPTIONS,
  RESTART_OPTIONS,
  SAVE_STANCE_OPTIONS,
  SAVE_TYPE_OPTIONS,
  TACKLE_TYPE_OPTIONS,
  type CardRecipientType,
  type CardType,
  type FoulInfractionType,
  type RestartType,
  type SaveStance,
  type SaveType,
  type TackleType,
} from '@/data/gameday';
import { lineupPlayerName } from '@/data/lineupDisplay';
import { getRestartRule, type ClubRestartRules } from '@/data/restartRules';
import type { Formation } from '@/data/squad';
import type { MatchStarter } from '@/data/gameday';
import type { useColors } from '@/hooks/useColors';
import type { SavedTeam, SquadData } from '@/store/squadContextModel';
import { CARD_RECIPIENT_MENU_OPTIONS } from './gamedayHelpers';
import { styles } from './gamedayStyles';

type PendingSharedAction = {
  type: 'shot' | 'foul' | 'interception' | 'good-save' | 'good-tackle' | 'card';
  recordedAt: string;
  minute: number;
};

export function OpponentEventModal({
  activeMatch,
  activeRoster,
  chooseOpponentCardRecipientOption,
  clubRestartRules,
  chooseOpponentStaffRecipient,
  closeOpponentAction,
  colors,
  displayKit,
  eligiblePlayers,
  expandedOpponentCardRecipient,
  expandedOpponentChoiceId,
  foulPlayerBenchExpanded,
  foulRestartTakerId,
  foulRestartTakerNumber,
  foulRestartType,
  foulVictimPlayerId,
  keeperAtTop,
  lineupDisplay,
  opponentActionNotes,
  opponentActionPlayer,
  opponentActionScrollRef,
  opponentActionVisible,
  opponentActionY,
  opponentAddDisabled,
  opponentCard,
  opponentCardRecipientType,
  opponentEventSummary,
  opponentFormComplete,
  opponentInfraction,
  opponentInfractionNotes,
  opponentNotesExpanded,
  opponentProgressIndex,
  opponentProgressSteps,
  opponentSaveStances,
  opponentSaveType,
  opponentShotPairedToSave,
  opponentShotTarget,
  opponentTackleType,
  pendingSharedAction,
  saveOpponentAction,
  setExpandedOpponentChoiceId,
  setFoulPlayerBenchExpanded,
  setFoulRestartTakerId,
  setFoulRestartTakerNumber,
  setFoulRestartType,
  setFoulVictimPlayerId,
  setOpponentActionNotes,
  setOpponentActionPlayer,
  setOpponentCard,
  setOpponentCardRecipientType,
  setOpponentInfraction,
  setOpponentInfractionNotes,
  setOpponentNotesExpanded,
  setOpponentSaveStances,
  setOpponentSaveType,
  setOpponentShotTarget,
  setOpponentTackleType,
  setTurnoverLostPlayerId,
  showOpponentCoachChoices,
  summaryCardRecipientLabel,
  turnoverLostPlayerId,
  foulPickerFormation,
  foulPickerOnField,
  setExpandedOpponentCardRecipient,
}: {
  activeMatch: { opponentRoster: string[] } | null;
  activeRoster: SavedTeam | undefined;
  chooseOpponentCardRecipientOption: (value: string) => void;
  clubRestartRules: ClubRestartRules;
  chooseOpponentStaffRecipient: (role: 'coach' | 'assistant-coach') => void;
  closeOpponentAction: () => void;
  colors: ReturnType<typeof useColors>;
  displayKit: { keeper: string; outfield: string };
  eligiblePlayers: SquadData['players'];
  expandedOpponentCardRecipient: 'coach' | null;
  expandedOpponentChoiceId: string | null;
  foulPlayerBenchExpanded: boolean;
  foulRestartTakerId: string | null;
  foulRestartTakerNumber: string;
  foulRestartType: RestartType | null;
  foulVictimPlayerId: string | null;
  keeperAtTop: boolean;
  lineupDisplay: SquadData['lineupDisplay'];
  opponentActionNotes: string;
  opponentActionPlayer: string | null;
  opponentActionScrollRef: RefObject<ScrollView | null>;
  opponentActionVisible: boolean;
  opponentActionY: (id: string, y: number) => void;
  opponentAddDisabled: boolean;
  opponentCard: CardType | null;
  opponentCardRecipientType: CardRecipientType | null;
  opponentEventSummary: EventSelectionSummaryRow[];
  opponentFormComplete: boolean;
  opponentInfraction: FoulInfractionType | null;
  opponentInfractionNotes: string;
  opponentNotesExpanded: boolean;
  opponentProgressIndex: number;
  opponentProgressSteps: string[];
  opponentSaveStances: SaveStance[];
  opponentSaveType: SaveType | null;
  opponentShotPairedToSave: boolean;
  opponentShotTarget: boolean | null;
  opponentTackleType: TackleType | null;
  pendingSharedAction: PendingSharedAction | null;
  saveOpponentAction: () => void;
  setExpandedOpponentChoiceId: Dispatch<SetStateAction<string | null>>;
  setFoulPlayerBenchExpanded: Dispatch<SetStateAction<boolean>>;
  setFoulRestartTakerId: Dispatch<SetStateAction<string | null>>;
  setFoulRestartTakerNumber: Dispatch<SetStateAction<string>>;
  setFoulRestartType: Dispatch<SetStateAction<RestartType | null>>;
  setFoulVictimPlayerId: Dispatch<SetStateAction<string | null>>;
  setOpponentActionNotes: Dispatch<SetStateAction<string>>;
  setOpponentActionPlayer: Dispatch<SetStateAction<string | null>>;
  setOpponentCard: Dispatch<SetStateAction<CardType | null>>;
  setOpponentCardRecipientType: Dispatch<SetStateAction<CardRecipientType | null>>;
  setOpponentInfraction: Dispatch<SetStateAction<FoulInfractionType | null>>;
  setOpponentInfractionNotes: Dispatch<SetStateAction<string>>;
  setOpponentNotesExpanded: Dispatch<SetStateAction<boolean>>;
  setOpponentSaveStances: Dispatch<SetStateAction<SaveStance[]>>;
  setOpponentSaveType: Dispatch<SetStateAction<SaveType | null>>;
  setOpponentShotTarget: Dispatch<SetStateAction<boolean | null>>;
  setOpponentTackleType: Dispatch<SetStateAction<TackleType | null>>;
  setTurnoverLostPlayerId: Dispatch<SetStateAction<string | null>>;
  showOpponentCoachChoices: boolean;
  summaryCardRecipientLabel: string | undefined;
  turnoverLostPlayerId: string | null;
  foulPickerFormation: Formation | null;
  foulPickerOnField: MatchStarter[];
  setExpandedOpponentCardRecipient: Dispatch<SetStateAction<'coach' | null>>;
}) {
  const toggleOpponentMenu = (id: string) => {
    const nextId = expandedOpponentChoiceId === id ? null : id;
    setExpandedOpponentChoiceId(nextId);
    if (id === 'card-recipient' || id === 'foul-card-recipient') {
      setExpandedOpponentCardRecipient(nextId && opponentCardRecipientType !== 'player' ? 'coach' : null);
    }
  };
  const nextOpponentChoiceId = (id: string, optionId: string): string | null => {
    const afterOptionalCard = eligiblePlayers.length ? 'fouled-player' : 'restart-awarded';
    if (id === 'infraction') return optionId === 'other' ? 'other-description' : 'foul-card';
    if (id === 'foul-card') return optionId === 'none' ? afterOptionalCard : 'foul-card-recipient';
    if (id === 'foul-card-recipient') return optionId === 'coach'
      ? id
      : eligiblePlayers.length ? 'fouled-player' : 'restart-awarded';
    if (id === 'fouled-player') return 'restart-awarded';
    if (id === 'restart-awarded') return eligiblePlayers.length ? 'restart-taker' : 'opponent-player';
    if (id === 'restart-taker' || id === 'restart-number') return 'opponent-player';
    if (id === 'shot-target') return 'opponent-player';
    if (id === 'save-type') return 'save-stance';
    if (id === 'tackle-type') return 'turnover-lost';
    if (id === 'turnover-lost') return 'opponent-player';
    if (id === 'save-stance') return 'opponent-player';
    if (id === 'card-color') return 'card-recipient';
    if (id === 'card-recipient') return optionId === 'coach' ? id : 'opponent-player';
    return null;
  };
  const renderOpponentChoiceMenu = (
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
      expanded={expandedOpponentChoiceId === id}
      onToggle={toggleOpponentMenu}
      onSelect={(optionId) => {
        onSelect(optionId);
        setExpandedOpponentChoiceId(nextOpponentChoiceId(id, optionId));
      }}
      optional={optional}
      placeholder={placeholder}
      testIDPrefix={`opponent-${id}`}
    />
  );
  const renderOpponentTextMenu = (
    id: string,
    label: string,
    value: string,
    placeholder: string,
    onChangeText: (value: string) => void,
    nextId: string | null,
    keyboardType?: 'default' | 'number-pad',
    testID?: string,
  ) => {
    const hasValue = !!value.trim();
    const options = hasValue ? [{ id: 'entered', label: value.trim() }] : [];
    return (
      <View onLayout={(event) => opponentActionY(id, event.nativeEvent.layout.y)}>
        <EventChoiceMenu
          id={id}
          label={label}
          value={hasValue ? 'entered' : null}
          options={options}
          expanded={expandedOpponentChoiceId === id}
          onToggle={toggleOpponentMenu}
          onSelect={() => {}}
          placeholder={placeholder}
          testIDPrefix={`opponent-${id}`}
        >
          <TextInput
            value={value}
            onChangeText={onChangeText}
            onSubmitEditing={() => setExpandedOpponentChoiceId(nextId)}
            keyboardType={keyboardType}
            returnKeyType="done"
            placeholder={placeholder}
            placeholderTextColor={colors.mutedForeground}
            maxLength={keyboardType === 'number-pad' ? 3 : 240}
            multiline={keyboardType !== 'number-pad'}
            style={[styles.input, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
            testID={testID}
          />
        </EventChoiceMenu>
      </View>
    );
  };
  const renderFoulTeamPlayerMenu = (
    id: 'fouled-player' | 'restart-taker' | 'turnover-lost',
    label: string,
    selectedId: string | null,
    onSelect: (playerId: string) => void,
    placeholder = 'Choose player',
  ) => {
    const options = eligiblePlayers.map((player) => ({
      id: player.id,
      label: `${player.jerseyNumber.trim() ? `#${player.jerseyNumber.trim()} ` : ''}${player.nickname.trim() || player.firstName.trim() || player.lastName.trim()}`,
    }));
    const fieldIds = new Set(foulPickerOnField.map((starter) => starter.playerId));
    const benchPlayers = eligiblePlayers.filter((player) => !fieldIds.has(player.id));
    const sortedRows = foulPickerFormation
      ? keeperAtTop ? foulPickerFormation.rows : [...foulPickerFormation.rows].reverse()
      : [];
    const startersBySlot = new Map(foulPickerOnField.map((starter) => [starter.slotId, starter]));
    const selectPlayer = (playerId: string) => {
      onSelect(playerId);
      setFoulPlayerBenchExpanded(false);
      setExpandedOpponentChoiceId(nextOpponentChoiceId(id, playerId));
    };
    if (!foulPickerFormation || !foulPickerOnField.length) {
      return (
        <View onLayout={(event) => opponentActionY(id, event.nativeEvent.layout.y)}>
          {renderOpponentChoiceMenu(id, label, selectedId, options, selectPlayer, false, placeholder)}
        </View>
      );
    }
    return (
      <View onLayout={(event) => opponentActionY(id, event.nativeEvent.layout.y)}>
        <EventChoiceMenu
          id={id}
          label={label}
          value={selectedId}
          options={options}
          expanded={expandedOpponentChoiceId === id}
          onToggle={toggleOpponentMenu}
          onSelect={selectPlayer}
          placeholder={placeholder}
          testIDPrefix={`opponent-${id}`}
        >
          <View
            style={[
              styles.foulFormationPitch,
              foulPickerFormation.custom ? styles.customFoulFormationPitch : null,
              { backgroundColor: colors.pitch, borderColor: colors.pitchLine },
            ]}
            testID={`opponent-${id}-formation-picker`}
          >
            {foulPickerFormation.custom ? (
              <>
                <PitchMarkings color={colors.pitchLine} testID={`opponent-${id}-custom-pitch-markings`} />
                {foulPickerFormation.rows.flatMap((row) => row.slots.map((slot) => {
                  const starter = startersBySlot.get(slot.id);
                  const player = starter && eligiblePlayers.find((candidate) => candidate.id === starter.playerId);
                  if (!starter || !player) return null;
                  const selected = selectedId === player.id;
                  const name = lineupPlayerName(player, lineupDisplay) || player.nickname.trim() || player.firstName.trim() || 'Player';
                  return (
                    <Pressable
                      key={player.id}
                      accessibilityRole="button"
                      accessibilityLabel={`${name}, ${slot.displayName || starter.positionCode}`}
                      accessibilityState={{ selected }}
                      onPress={() => selectPlayer(player.id)}
                      style={({ pressed }) => [
                        styles.foulFormationPlayer,
                        styles.customFoulFormationPlayer,
                        {
                          left: `${slot.x ?? 50}%`,
                          top: `${keeperAtTop ? 100 - (slot.y ?? 50) : slot.y ?? 50}%`,
                          opacity: pressed ? 0.72 : 1,
                        },
                      ]}
                      testID={`opponent-${id}-option-${player.id}`}
                    >
                      <View style={[styles.foulMarkerWrap, selected ? { borderColor: colors.primary, backgroundColor: colors.primarySoft } : null]}>
                        <PlayerMarker
                          shape={lineupDisplay.markerShape}
                          color={starter.positionCode === 'GK' ? displayKit.keeper : displayKit.outfield}
                          number={lineupDisplay.number ? player.jerseyNumber : ''}
                          size={38}
                        />
                      </View>
                      <Text numberOfLines={1} style={[styles.foulFormationPlayerName, { color: colors.pitchText }]}>
                        {name} · {slot.displayName || starter.positionCode}
                      </Text>
                    </Pressable>
                  );
                }))}
              </>
            ) : sortedRows.map((row) => {
              const slots = keeperAtTop ? [...row.slots].reverse() : row.slots;
              const rowPlayers = slots.flatMap((slot) => {
                const starter = startersBySlot.get(slot.id);
                const player = starter ? eligiblePlayers.find((candidate) => candidate.id === starter.playerId) : null;
                return starter && player ? [{ starter, player }] : [];
              });
              if (!rowPlayers.length) return null;
              return (
                <View key={row.label} style={styles.foulFormationLine}>
                  {rowPlayers.map(({ starter, player }) => {
                    const selected = selectedId === player.id;
                    const name = lineupPlayerName(player, lineupDisplay) || player.nickname.trim() || player.firstName.trim() || 'Player';
                    return (
                      <Pressable
                        key={player.id}
                        accessibilityRole="button"
                        accessibilityLabel={`${name}, ${starter.positionCode}`}
                        accessibilityState={{ selected }}
                        onPress={() => selectPlayer(player.id)}
                        style={({ pressed }) => [styles.foulFormationPlayer, { opacity: pressed ? 0.72 : 1 }]}
                        testID={`opponent-${id}-option-${player.id}`}
                      >
                        <View style={[styles.foulMarkerWrap, selected ? { borderColor: colors.primary, backgroundColor: colors.primarySoft } : null]}>
                          <PlayerMarker
                            shape={lineupDisplay.markerShape}
                            color={starter.positionCode === 'GK' ? displayKit.keeper : displayKit.outfield}
                            number={lineupDisplay.number ? player.jerseyNumber : ''}
                            size={38}
                          />
                        </View>
                        <Text numberOfLines={1} style={[styles.foulFormationPlayerName, { color: colors.pitchText }]}>
                          {name} · {starter.positionCode}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              );
            })}
          </View>
          {benchPlayers.length ? (
            <View style={[styles.foulFormationBench, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: foulPlayerBenchExpanded }}
                onPress={() => setFoulPlayerBenchExpanded((expanded) => !expanded)}
                style={[
                  styles.foulFormationBenchHeader,
                  {
                    backgroundColor: submenuTogglePalette(colors, foulPlayerBenchExpanded).backgroundColor,
                    borderColor: submenuTogglePalette(colors, foulPlayerBenchExpanded).borderColor,
                    borderWidth: 1,
                    borderRadius: 8,
                  },
                ]}
                testID="opponent-foul-picker-bench-toggle"
              >
                <Text style={[styles.foulFormationBenchLabel, { color: colors.mutedForeground }]}>
                  Bench · {benchPlayers.length}
                </Text>
                <Feather
                  name={foulPlayerBenchExpanded ? 'chevron-up' : 'chevron-down'}
                  size={16}
                  color={submenuTogglePalette(colors, foulPlayerBenchExpanded).chevronColor}
                />
              </Pressable>
              {foulPlayerBenchExpanded ? (
                <View style={styles.foulFormationLine}>
                  {benchPlayers.map((player) => {
                    const selected = selectedId === player.id;
                    const name = lineupPlayerName(player, lineupDisplay) || player.nickname.trim() || player.firstName.trim() || 'Player';
                    return (
                      <Pressable
                        key={player.id}
                        accessibilityRole="button"
                        accessibilityLabel={`${name}, bench`}
                        accessibilityState={{ selected }}
                        onPress={() => selectPlayer(player.id)}
                        style={({ pressed }) => [styles.foulFormationPlayer, { opacity: pressed ? 0.72 : 1 }]}
                        testID={`opponent-${id}-option-${player.id}`}
                      >
                        <View style={[styles.foulMarkerWrap, selected ? { borderColor: colors.primary, backgroundColor: colors.primarySoft } : null]}>
                          <PlayerMarker
                            shape={lineupDisplay.markerShape}
                            color={displayKit.outfield}
                            number={lineupDisplay.number ? player.jerseyNumber : ''}
                            size={38}
                          />
                        </View>
                        <Text numberOfLines={1} style={[styles.foulFormationPlayerName, { color: colors.foreground }]}>
                          {name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
            </View>
          ) : null}
        </EventChoiceMenu>
      </View>
    );
  };

  return (
    <>
      <Modal
        visible={opponentActionVisible}
        transparent
        animationType="fade"
        onRequestClose={closeOpponentAction}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.matchSheet, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>
                Opponent {pendingSharedAction?.type ?? 'event'}
              </Text>
              <View style={styles.opponentHeaderActions}>
                <Pressable accessibilityRole="button" accessibilityLabel="Add opponent event"
                  disabled={opponentAddDisabled}
                  onPress={saveOpponentAction}
                  style={[styles.headerLogButton, { backgroundColor: colors.primary, opacity: opponentAddDisabled ? 0.5 : 1 }]}
                >
                  <Text style={[styles.headerAddText, { color: colors.primaryForeground }]}>Add</Text>
                </Pressable>
                <Pressable accessibilityLabel="Close opponent event" onPress={closeOpponentAction} hitSlop={8}>
                  <Feather name="x" size={20} color={colors.mutedForeground} />
                </Pressable>
              </View>
            </View>
            <EventProgress
              title={`Opponent ${pendingSharedAction?.type ?? 'event'}`}
              steps={opponentProgressSteps}
              activeIndex={opponentProgressIndex}
            />
            <ScrollView
              ref={opponentActionScrollRef}
              style={styles.opponentActionScroll}
              contentContainerStyle={styles.opponentActionContent}
            >
              <EventSelectionSummary rows={opponentEventSummary} />
              {pendingSharedAction?.type === 'shot' && !opponentShotPairedToSave ? (
                <View onLayout={(event) => opponentActionY('shot-target', event.nativeEvent.layout.y)}>
                  {renderOpponentChoiceMenu(
                    'shot-target',
                    'Shot target',
                    opponentShotTarget === null ? null : opponentShotTarget ? 'on' : 'off',
                    [
                      { id: 'on', label: 'On target' },
                      { id: 'off', label: 'Off target' },
                    ],
                    (value) => setOpponentShotTarget((current) => current === (value === 'on') ? null : value === 'on'),
                    true,
                    'Optional',
                  )}
                </View>
              ) : null}
              {pendingSharedAction?.type === 'good-save' ? (
                <>
                <View onLayout={(event) => opponentActionY('save-type', event.nativeEvent.layout.y)}>
                  {renderOpponentChoiceMenu(
                    'save-type',
                    'Save technique',
                    opponentSaveType,
                    SAVE_TYPE_OPTIONS,
                    (value) => setOpponentSaveType((current) => current === value ? null : value as SaveType),
                    true,
                    'Optional',
                  )}
                </View>
                <View onLayout={(event) => opponentActionY('save-stance', event.nativeEvent.layout.y)}>
                  {renderOpponentChoiceMenu(
                    'save-stance',
                    'Stance / movement',
                    opponentSaveStances[0] ?? null,
                    SAVE_STANCE_OPTIONS,
                    (value) => setOpponentSaveStances((current) =>
                      current[0] === value ? [] : [value as SaveStance]),
                    true,
                    'Optional',
                  )}
                </View>
                </>
              ) : null}
              {pendingSharedAction?.type === 'good-tackle' ? (
                <View onLayout={(event) => opponentActionY('tackle-type', event.nativeEvent.layout.y)}>
                  {renderOpponentChoiceMenu(
                    'tackle-type',
                    'Tackle type',
                    opponentTackleType,
                    TACKLE_TYPE_OPTIONS,
                    (value) => setOpponentTackleType((current) => current === value ? null : value as TackleType),
                    true,
                    'Optional',
                  )}
                </View>
              ) : null}
              {(pendingSharedAction?.type === 'good-tackle' || pendingSharedAction?.type === 'interception') && eligiblePlayers.length ? (
                renderFoulTeamPlayerMenu(
                  'turnover-lost',
                  'Our player who lost possession',
                  turnoverLostPlayerId,
                  setTurnoverLostPlayerId,
                )
              ) : null}
              {pendingSharedAction?.type === 'card' ? (
                <>
                <View onLayout={(event) => opponentActionY('card-color', event.nativeEvent.layout.y)}>
                  {renderOpponentChoiceMenu(
                    'card-color',
                    'Card color',
                    opponentCard,
                    [
                      { id: 'yellow', label: 'Yellow' },
                      { id: 'red', label: 'Red' },
                    ],
                    (value) => setOpponentCard(value as CardType),
                  )}
                </View>
                <View onLayout={(event) => opponentActionY('card-recipient', event.nativeEvent.layout.y)}>
                  {renderOpponentChoiceMenu(
                    'card-recipient',
                    'Card recipient',
                    opponentCardRecipientType === 'player' ? 'player' :
                      opponentCardRecipientType === 'coach' || opponentCardRecipientType === 'assistant-coach' || expandedOpponentCardRecipient === 'coach' ? 'coach' : null,
                    CARD_RECIPIENT_MENU_OPTIONS,
                    chooseOpponentCardRecipientOption,
                    false,
                    summaryCardRecipientLabel ?? (expandedOpponentCardRecipient === 'coach' ? 'Choose a coach' : 'Choose recipient'),
                  )}
                  {showOpponentCoachChoices ? (
                    <CoachRecipientChoices
                      selected={opponentCardRecipientType}
                      side="opponent"
                      testIDPrefix="opponent-event-card-coach"
                      onSelect={chooseOpponentStaffRecipient}
                    />
                  ) : null}
                </View>
                </>
              ) : null}
              {pendingSharedAction?.type === 'foul' ? (
                <>
                  <View onLayout={(event) => opponentActionY('infraction', event.nativeEvent.layout.y)}>
                    <FoulInfractionMenu
                      value={opponentInfraction}
                      expanded={expandedOpponentChoiceId === 'infraction'}
                      onToggle={toggleOpponentMenu}
                      testIDPrefix="opponent-infraction"
                      onSelect={(value) => {
                        if (opponentInfraction !== value) setOpponentCard(null);
                        setOpponentInfraction(value);
                        setFoulRestartType(getRestartRule(clubRestartRules, activeRoster?.clubId, activeRoster?.ageGroup, value));
                        setExpandedOpponentChoiceId(value === 'other' ? 'other-description' : 'foul-card');
                      }}
                    />
                  </View>
                  {opponentInfraction === 'other'
                    ? renderOpponentTextMenu(
                        'other-description',
                        'Description (required)',
                        opponentInfractionNotes,
                        'What happened?',
                        setOpponentInfractionNotes,
                        'foul-card',
                        'default',
                        'opponent-other-description',
                      )
                    : null}
                  <View onLayout={(event) => opponentActionY('foul-card', event.nativeEvent.layout.y)}>
                    {renderOpponentChoiceMenu(
                      'foul-card',
                      'Card',
                      opponentCard ?? 'none',
                      [
                        { id: 'none', label: 'No card' },
                        { id: 'yellow', label: 'Yellow' },
                        { id: 'red', label: 'Red' },
                      ],
                      (value) => {
                        const nextCard = value === 'none' ? null : value as CardType;
                        setOpponentCard(nextCard);
                        setOpponentCardRecipientType((current) => nextCard ? current ?? 'player' : null);
                      },
                      true,
                    )}
                  </View>
                  {opponentCard ? (
                    <View onLayout={(event) => opponentActionY('foul-card-recipient', event.nativeEvent.layout.y)}>
                      {renderOpponentChoiceMenu(
                        'foul-card-recipient',
                        'Card recipient',
                        opponentCardRecipientType === 'player' ? 'player' :
                          opponentCardRecipientType === 'coach' || opponentCardRecipientType === 'assistant-coach' || expandedOpponentCardRecipient === 'coach' ? 'coach' : null,
                        CARD_RECIPIENT_MENU_OPTIONS,
                        chooseOpponentCardRecipientOption,
                        false,
                        summaryCardRecipientLabel ?? (expandedOpponentCardRecipient === 'coach' ? 'Choose a coach' : 'Choose recipient'),
                      )}
                      {showOpponentCoachChoices ? (
                        <CoachRecipientChoices
                          selected={opponentCardRecipientType}
                          side="opponent"
                          testIDPrefix="opponent-foul-card-coach"
                          onSelect={chooseOpponentStaffRecipient}
                        />
                      ) : null}
                    </View>
                  ) : null}
                  {eligiblePlayers.length ? renderFoulTeamPlayerMenu(
                    'fouled-player',
                    'Who was fouled?',
                    foulVictimPlayerId,
                    setFoulVictimPlayerId,
                  ) : null}
                  <View onLayout={(event) => opponentActionY('restart-awarded', event.nativeEvent.layout.y)}>
                    {renderOpponentChoiceMenu(
                      'restart-awarded',
                      'Restart awarded',
                      foulRestartType,
                      RESTART_OPTIONS,
                      (value) => setFoulRestartType(value as RestartType),
                    )}
                  </View>
                  {eligiblePlayers.length ? (
                    renderFoulTeamPlayerMenu(
                      'restart-taker',
                      'Who will take it?',
                      foulRestartTakerId,
                      (value) => { setFoulRestartTakerId(value); setFoulRestartTakerNumber(''); },
                    )
                  ) : (
                    renderOpponentTextMenu(
                      'restart-number',
                      'Restart taker number · optional',
                      foulRestartTakerNumber,
                      'Player number',
                      setFoulRestartTakerNumber,
                      'opponent-player',
                      'number-pad',
                      'opponent-restart-taker-number',
                    )
                  )}
                </>
              ) : null}
              {!(pendingSharedAction?.type === 'card' && opponentCardRecipientType !== 'player') ? (
                <View onLayout={(event) => opponentActionY('opponent-player', event.nativeEvent.layout.y)}>
                  {renderOpponentChoiceMenu(
                    'opponent-player',
                    pendingSharedAction?.type === 'card' ? 'Player carded' : 'Player',
                    opponentActionPlayer ?? 'unassigned',
                    [
                      { id: 'unassigned', label: 'Unassigned' },
                      ...(activeMatch?.opponentRoster ?? []).map((name, index) => ({ id: `${index}:${name}`, label: name })),
                    ],
                    (value) => {
                      if (value === 'unassigned') setOpponentActionPlayer(null);
                      else {
                        const name = activeMatch?.opponentRoster[Number(value.slice(0, value.indexOf(':')))];
                        setOpponentActionPlayer(name ?? null);
                      }
                    },
                    true,
                  )}
                </View>
              ) : null}
              {opponentFormComplete ? (
                <View style={styles.optionalEventNotes}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: opponentNotesExpanded }}
                    onPress={() => setOpponentNotesExpanded((expanded) => !expanded)}
                    style={[
                      styles.notesToggle,
                      {
                        backgroundColor: submenuTogglePalette(colors, opponentNotesExpanded).backgroundColor,
                        borderColor: submenuTogglePalette(colors, opponentNotesExpanded).borderColor,
                        borderWidth: 1,
                        borderRadius: 8,
                        paddingHorizontal: 8,
                      },
                    ]}
                    testID="opponent-event-notes-toggle"
                  >
                    <Text style={[styles.optionalNotesLabel, { color: submenuTogglePalette(colors, opponentNotesExpanded).textColor }]}>Add a note · optional</Text>
                    <Feather
                      name={opponentNotesExpanded ? 'chevron-up' : 'chevron-down'}
                      size={16}
                      color={submenuTogglePalette(colors, opponentNotesExpanded).chevronColor}
                    />
                  </Pressable>
                  {opponentNotesExpanded ? (
                    <TextInput
                      value={opponentActionNotes}
                      onChangeText={setOpponentActionNotes}
                      placeholder="Add a detail about the play"
                      placeholderTextColor={colors.mutedForeground}
                      maxLength={240}
                      multiline
                      numberOfLines={3}
                      textAlignVertical="top"
                      style={[styles.input, styles.optionalNotesInput, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
                      testID="opponent-event-notes"
                    />
                  ) : null}
                </View>
              ) : null}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}
