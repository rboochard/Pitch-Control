import { useRef, useState } from 'react';
import type { ScrollView } from 'react-native';
import {
  CARD_RECIPIENT_OPTIONS,
  FOUL_INFRACTION_OPTIONS,
  RESTART_OPTIONS,
  SAVE_STANCE_OPTIONS,
  SAVE_TYPE_OPTIONS,
  TACKLE_TYPE_OPTIONS,
  getMatchElapsedSeconds,
  type CardRecipientType,
  type CardType,
  type FoulInfractionType,
  type GameDayMatch,
  type MatchActionType,
  type RestartType,
  type SaveStance,
  type SaveType,
  type TackleType,
} from '@/data/gameday';
import type { Player } from '@/data/squad';
import type { EventSelectionSummaryRow } from '@/components/EventSelectionSummary';
import type { SquadContextValue } from '@/store/squadContextModel';

type EventActions = Pick<SquadContextValue, 'recordOpponentEvent' | 'stopMatchClock' | 'addMatchAction'>;

type EventActionInput = {
  activeMatch: GameDayMatch | null;
  eligiblePlayers: Player[];
  goalMatchOnField: { playerId: string }[];
  currentGoalkeeperId: string | null;
} & EventActions;

export function useGamedayEventActions({
  activeMatch,
  eligiblePlayers,
  goalMatchOnField,
  currentGoalkeeperId,
  recordOpponentEvent,
  stopMatchClock,
  addMatchAction,
}: EventActionInput) {
  const pendingOpponentSaveRef = useRef<{
    matchId: string;
    recordedAt: string;
    minute: number;
    details: NonNullable<Parameters<typeof recordOpponentEvent>[4]>;
  } | null>(null);
  const [actionType, setActionType] = useState<MatchActionType | null>(null);
  const [goalModalVisible, setGoalModalVisible] = useState(false);
  const [goalRecordedAt, setGoalRecordedAt] = useState<string | null>(null);
  const [goalScorerDefaultId, setGoalScorerDefaultId] = useState<string | null>(null);
  const [lastShotPlayerId, setLastShotPlayerId] = useState<string | null>(null);
  const [teamChoiceVisible, setTeamChoiceVisible] = useState(false);
  const [pendingSharedAction, setPendingSharedAction] = useState<{
    type: 'shot' | 'foul' | 'interception' | 'good-save' | 'good-tackle' | 'card';
    recordedAt: string;
    minute: number;
  } | null>(null);
  const [opponentActionVisible, setOpponentActionVisible] = useState(false);
  const [opponentShotPairedToSave, setOpponentShotPairedToSave] = useState(false);
  const [opponentSavePairedToShot, setOpponentSavePairedToShot] = useState(false);
  const [ourShotPairedToSave, setOurShotPairedToSave] = useState(false);
  const [ourSavePairedToShot, setOurSavePairedToShot] = useState(false);
  const [opponentActionPlayer, setOpponentActionPlayer] = useState<string | null>(null);
  const [turnoverLostPlayerId, setTurnoverLostPlayerId] = useState<string | null>(null);
  const [opponentInfraction, setOpponentInfraction] = useState<FoulInfractionType | null>(null);
  const [expandedOpponentChoiceId, setExpandedOpponentChoiceId] = useState<string | null>(null);
  const [foulPlayerBenchExpanded, setFoulPlayerBenchExpanded] = useState(false);
  const [opponentInfractionNotes, setOpponentInfractionNotes] = useState('');
  const [opponentCard, setOpponentCard] = useState<CardType | null>(null);
  const [opponentCardRecipientType, setOpponentCardRecipientType] = useState<CardRecipientType | null>(null);
  const [expandedOpponentCardRecipient, setExpandedOpponentCardRecipient] = useState<'coach' | null>(null);
  const [opponentSaveType, setOpponentSaveType] = useState<SaveType | null>(null);
  const [opponentSaveStances, setOpponentSaveStances] = useState<SaveStance[]>([]);
  const [opponentTackleType, setOpponentTackleType] = useState<TackleType | null>(null);
  const [opponentActionNotes, setOpponentActionNotes] = useState('');
  const [opponentNotesExpanded, setOpponentNotesExpanded] = useState(false);
  const [opponentShotTarget, setOpponentShotTarget] = useState<boolean | null>(null);
  const [foulVictimPlayerId, setFoulVictimPlayerId] = useState<string | null>(null);
  const [foulRestartType, setFoulRestartType] = useState<RestartType | null>(null);
  const [foulRestartTakerId, setFoulRestartTakerId] = useState<string | null>(null);
  const [foulRestartTakerNumber, setFoulRestartTakerNumber] = useState('');
  const opponentActionScrollRef = useRef<ScrollView>(null);
  const opponentSectionYs = useRef<Record<string, number>>({});
  const [actionRecordedAt, setActionRecordedAt] = useState<string | null>(null);
  const [actionInitialPlayerId, setActionInitialPlayerId] = useState<string | null>(null);
  const [actionRecordedMinute, setActionRecordedMinute] = useState<number | null>(null);
  const [pendingShot, setPendingShot] = useState<{
    matchId: string;
    eventId: string;
    recordedAt: string;
    minute: number;
    playerName: string | null;
    notes: string;
  } | null>(null);
  const [pendingTeamShot, setPendingTeamShot] = useState<{
    matchId: string;
    playerId: string;
    notes: string;
    recordedAt: string;
    minute: number;
  } | null>(null);
  const shotGoalSavedRef = useRef(false);
  const [shotResolutionSide, setShotResolutionSide] = useState<'them' | 'us' | null>(null);
  const [shotPromptVisible, setShotPromptVisible] = useState(false);
  const captureEventMoment = () => {
    const recordedAt = new Date().toISOString();
    const minute = activeMatch
      ? Math.floor(getMatchElapsedSeconds(activeMatch, new Date(recordedAt).getTime()) / 60)
      : 0;
    return { recordedAt, minute };
  };
  const beginSharedAction = (type: 'shot' | 'foul' | 'interception') => {
    if (!activeMatch) return;
    const moment = captureEventMoment();
    setFoulPlayerBenchExpanded(false);
    setPendingSharedAction({ type, ...moment });
    setTeamChoiceVisible(true);
  };
  const beginOpponentQuickAction = (
    type: 'shot' | 'good-save' | 'good-tackle' | 'card',
    eventMoment?: { recordedAt: string; minute: number },
    pairing?: { shotAlreadySaved?: boolean; saveAlreadyPaired?: boolean },
  ) => {
    if (!activeMatch) return;
    setPendingSharedAction({ type, ...(eventMoment ?? captureEventMoment()) });
    setOpponentShotPairedToSave(!!pairing?.shotAlreadySaved);
    setOpponentSavePairedToShot(!!pairing?.saveAlreadyPaired);
    setOpponentActionPlayer(null);
    setOpponentCard(null);
    setOpponentCardRecipientType(type === 'card' ? 'player' : null);
    setExpandedOpponentCardRecipient(null);
    setOpponentSaveType(null);
    setOpponentSaveStances([]);
    setOpponentTackleType(null);
    setTurnoverLostPlayerId(null);
    setOpponentShotTarget(pairing?.shotAlreadySaved ? true : null);
    setOpponentActionNotes('');
    setOpponentNotesExpanded(false);
    setExpandedOpponentChoiceId(type === 'shot' ? pairing?.shotAlreadySaved ? 'opponent-player' : 'shot-target'
      : type === 'card' ? 'card-color'
        : type === 'good-save' ? 'save-type'
          : type === 'good-tackle' ? 'tackle-type' : 'opponent-player');
    setOpponentActionVisible(true);
  };
  const beginOurQuickAction = (
    type: 'shot' | 'good-save' | 'good-tackle' | 'card',
    eventMoment?: { recordedAt: string; minute: number },
    pairing?: { saveAlreadyPaired?: boolean; initialPlayerId?: string | null },
  ) => {
    const moment = eventMoment ?? captureEventMoment();
    setActionRecordedAt(moment.recordedAt);
    setActionRecordedMinute(moment.minute);
    setActionInitialPlayerId(pairing && 'initialPlayerId' in pairing
      ? pairing.initialPlayerId ?? null
      : type === 'good-save' ? currentGoalkeeperId : null);
    setOurShotPairedToSave(false);
    setOurSavePairedToShot(!!pairing?.saveAlreadyPaired);
    setActionType(type);
  };
  const beginOurGoal = () => {
    if (!activeMatch) return;
    const { recordedAt } = captureEventMoment();
    stopMatchClock(activeMatch.id, 'goal');
    setGoalRecordedAt(recordedAt);
    setGoalScorerDefaultId(null);
    setGoalModalVisible(true);
  };
  const savePendingShotOnly = () => {
    if (pendingShot) {
      recordOpponentEvent(
        pendingShot.matchId,
        'shot',
        pendingShot.recordedAt,
        pendingShot.minute,
        { onTarget: true, playerName: pendingShot.playerName, notes: pendingShot.notes },
      );
    }
    if (pendingTeamShot) {
      addMatchAction(
        pendingTeamShot.matchId,
        { type: 'shot', playerId: pendingTeamShot.playerId, onTarget: true, notes: pendingTeamShot.notes },
        pendingTeamShot.recordedAt,
      );
    }
    setPendingShot(null);
    setPendingTeamShot(null);
    setShotResolutionSide(null);
  };
  const chooseSharedActionTeam = (side: 'us' | 'them') => {
    if (!activeMatch || !pendingSharedAction) return;
    setTeamChoiceVisible(false);
    if (side === 'us') {
      setActionRecordedAt(pendingSharedAction.recordedAt);
      setActionType(pendingSharedAction.type);
      setPendingSharedAction(null);
      return;
    }
    setOpponentActionPlayer(null);
    setOpponentInfraction(null);
    setTurnoverLostPlayerId(null);
    setExpandedOpponentChoiceId(pendingSharedAction.type === 'shot' ? 'shot-target'
      : pendingSharedAction.type === 'card' ? 'card-color'
        : pendingSharedAction.type === 'foul' ? 'infraction'
          : pendingSharedAction.type === 'interception' ? 'turnover-lost' : 'opponent-player');
    setOpponentInfractionNotes('');
    setOpponentCard(null);
    setOpponentCardRecipientType(null);
    setExpandedOpponentCardRecipient(null);
    setOpponentSaveType(null);
    setOpponentSaveStances([]);
    setOpponentTackleType(null);
    setOpponentShotTarget(null);
    setOpponentActionNotes('');
    setOpponentNotesExpanded(false);
    setFoulVictimPlayerId(null);
    setFoulRestartType(null);
    setFoulRestartTakerId(null);
    setFoulRestartTakerNumber('');
    setOpponentActionVisible(true);
  };
  const saveOpponentAction = () => {
    if (!activeMatch || !pendingSharedAction) return;
    if (pendingSharedAction.type === 'card' && !opponentCard) return;
    if (pendingSharedAction.type === 'card' && !opponentCardRecipientType) return;
    if (pendingSharedAction.type === 'foul' && opponentCard && !opponentCardRecipientType) return;
    if (
      (pendingSharedAction.type === 'good-tackle' || pendingSharedAction.type === 'interception') &&
      eligiblePlayers.length > 0 &&
      !turnoverLostPlayerId
    ) return;
    const turnoverLostPlayer = eligiblePlayers.find((player) => player.id === turnoverLostPlayerId);
    const details = {
      playerName: opponentActionPlayer,
      turnoverLostPlayerId:
        pendingSharedAction.type === 'good-tackle' || pendingSharedAction.type === 'interception'
          ? turnoverLostPlayerId
          : null,
      turnoverLostPlayerName:
        pendingSharedAction.type === 'good-tackle' || pendingSharedAction.type === 'interception'
          ? turnoverLostPlayer?.nickname.trim() ||
            [turnoverLostPlayer?.firstName.trim(), turnoverLostPlayer?.lastName.trim()].filter(Boolean).join(' ') ||
            null
          : null,
      onTarget: pendingSharedAction.type === 'shot'
        ? opponentShotPairedToSave ? true : opponentShotTarget
        : null,
      saveType: pendingSharedAction.type === 'good-save' ? opponentSaveType : null,
      saveStances: pendingSharedAction.type === 'good-save' ? opponentSaveStances : [],
      tackleType: pendingSharedAction.type === 'good-tackle' ? opponentTackleType : null,
      infractionType: pendingSharedAction.type === 'foul' ? opponentInfraction : null,
      notes: [
        pendingSharedAction.type === 'foul' && opponentInfraction === 'other' ? opponentInfractionNotes.trim() : '',
        opponentActionNotes.trim(),
      ].filter(Boolean).join(' · '),
      card: pendingSharedAction.type === 'foul' || pendingSharedAction.type === 'card' ? opponentCard : null,
      cardRecipientType: (pendingSharedAction.type === 'foul' || pendingSharedAction.type === 'card') && opponentCard
        ? opponentCardRecipientType
        : null,
      fouledPlayerName: pendingSharedAction.type === 'foul'
        ? eligiblePlayers.find((player) => player.id === foulVictimPlayerId)?.nickname ||
          eligiblePlayers.find((player) => player.id === foulVictimPlayerId)?.firstName || null
        : null,
      restartType: pendingSharedAction.type === 'foul' ? foulRestartType : null,
      restartTakerName: pendingSharedAction.type === 'foul'
        ? eligiblePlayers.find((player) => player.id === foulRestartTakerId)?.nickname ||
          eligiblePlayers.find((player) => player.id === foulRestartTakerId)?.firstName || null
        : null,
      restartTakerNumber: pendingSharedAction.type === 'foul' ? foulRestartTakerNumber : null,
    };
    if (pendingSharedAction.type === 'foul' && (
      !opponentInfraction ||
      (opponentInfraction === 'other' && !opponentInfractionNotes.trim()) ||
      !foulRestartType ||
      (!!opponentCard && !opponentCardRecipientType) ||
      (eligiblePlayers.length > 0 && (!foulVictimPlayerId || !foulRestartTakerId))
    )) return;
    if (pendingSharedAction.type === 'shot' && details.onTarget === true && !opponentShotPairedToSave) {
      setPendingShot({
        matchId: activeMatch.id,
        eventId: '',
        recordedAt: pendingSharedAction.recordedAt,
        minute: pendingSharedAction.minute,
        playerName: opponentActionPlayer,
        notes: details.notes ?? '',
      });
      setShotResolutionSide('them');
    } else if (pendingSharedAction.type === 'good-save' && !opponentSavePairedToShot) {
      pendingOpponentSaveRef.current = {
        matchId: activeMatch.id,
        recordedAt: pendingSharedAction.recordedAt,
        minute: pendingSharedAction.minute,
        details,
      };
      setActionRecordedAt(pendingSharedAction.recordedAt);
      setActionRecordedMinute(pendingSharedAction.minute);
      setOurShotPairedToSave(true);
      setActionType('shot');
    } else {
      recordOpponentEvent(activeMatch.id, pendingSharedAction.type, pendingSharedAction.recordedAt, pendingSharedAction.minute, details);
      if (pendingSharedAction.type === 'shot') setOpponentShotPairedToSave(false);
      if (pendingSharedAction.type === 'good-save') setOpponentSavePairedToShot(false);
    }
    setOpponentActionVisible(false);
    setPendingSharedAction(null);
  };
  const closeOpponentAction = () => {
    if (activeMatch && opponentShotPairedToSave && pendingSharedAction?.type === 'shot') {
      recordOpponentEvent(
        activeMatch.id,
        'shot',
        pendingSharedAction.recordedAt,
        pendingSharedAction.minute,
        { onTarget: true },
      );
    }
    setOpponentShotPairedToSave(false);
    setOpponentSavePairedToShot(false);
    setOpponentActionVisible(false);
    setPendingSharedAction(null);
  };

  const opponentProgressItems: { id: string; label: string }[] = pendingSharedAction?.type === 'foul'
    ? [
        { id: 'infraction', label: 'Infraction' },
        { id: 'foul-card', label: 'Card' },
        ...(eligiblePlayers.length ? [{ id: 'fouled-player', label: 'Fouled player' }] : []),
        { id: 'restart-awarded', label: 'Restart' },
        ...(eligiblePlayers.length ? [{ id: 'restart-taker', label: 'Taker' }] : []),
        { id: 'opponent-player', label: 'Player' },
      ]
    : pendingSharedAction?.type === 'shot'
      ? opponentShotPairedToSave
        ? [{ id: 'opponent-player', label: 'Shooter' }]
        : [{ id: 'shot-target', label: 'Outcome' }, { id: 'opponent-player', label: 'Shooter' }]
      : pendingSharedAction?.type === 'card'
        ? [
            { id: 'card-color', label: 'Card' },
            { id: 'card-recipient', label: 'Recipient' },
            ...(opponentCardRecipientType === 'player' ? [{ id: 'opponent-player', label: 'Player' }] : []),
          ]
        : pendingSharedAction?.type === 'good-save'
          ? [{ id: 'save-type', label: 'Technique' }, { id: 'save-stance', label: 'Movement' }, { id: 'opponent-player', label: 'Keeper' }]
        : pendingSharedAction?.type === 'good-tackle'
            ? [{ id: 'tackle-type', label: 'Tackle type' }, ...(eligiblePlayers.length ? [{ id: 'turnover-lost', label: 'Turnover lost by' }] : []), { id: 'opponent-player', label: 'Player' }]
            : pendingSharedAction?.type === 'interception'
              ? [...(eligiblePlayers.length ? [{ id: 'turnover-lost', label: 'Turnover lost by' }] : []), { id: 'opponent-player', label: 'Player' }]
              : [{ id: 'opponent-player', label: 'Player' }];
  const opponentProgressSteps = opponentProgressItems.map(({ label }) => label);
  const opponentActiveProgressId = pendingSharedAction?.type === 'foul'
    ? expandedOpponentChoiceId === 'other-description'
      ? 'infraction'
      : expandedOpponentChoiceId === 'foul-card-recipient' ? 'foul-card'
        : expandedOpponentChoiceId === 'restart-number' ? 'restart-awarded' : expandedOpponentChoiceId
    : pendingSharedAction?.type === 'card' && expandedOpponentChoiceId === 'card-recipient'
      ? 'card-color'
      : expandedOpponentChoiceId;
  const activeOpponentProgressIndex = opponentProgressItems.findIndex(({ id }) => id === opponentActiveProgressId);
  const opponentProgressIndex = activeOpponentProgressIndex >= 0
    ? activeOpponentProgressIndex : Math.max(0, opponentProgressItems.length - 1);
  const opponentActionY = (id: string, y: number) => { opponentSectionYs.current[id] = y; };
  const changeOpponentSelection = (anchorId: string, menuId: string | null = anchorId) => {
    setExpandedOpponentChoiceId(menuId ?? anchorId);
    if (anchorId === 'fouled-player' || anchorId === 'restart-taker' || anchorId === 'turnover-lost') {
      const selectedPlayerId = anchorId === 'fouled-player'
        ? foulVictimPlayerId
        : anchorId === 'restart-taker' ? foulRestartTakerId : turnoverLostPlayerId;
      const onFieldIds = new Set(goalMatchOnField.map((starter) => starter.playerId));
      setFoulPlayerBenchExpanded(!!selectedPlayerId && !onFieldIds.has(selectedPlayerId));
    } else {
      setFoulPlayerBenchExpanded(false);
    }
    if ((menuId ?? anchorId) === 'card-recipient' || (menuId ?? anchorId) === 'foul-card-recipient') {
      setExpandedOpponentCardRecipient(opponentCardRecipientType !== 'player' ? 'coach' : null);
    }
    requestAnimationFrame(() => opponentActionScrollRef.current?.scrollTo({
      y: Math.max(0, opponentSectionYs.current[anchorId] ?? 0),
      animated: true,
    }));
  };
  const playerSummaryName = (id: string | null) => {
    const player = eligiblePlayers.find((candidate) => candidate.id === id);
    return player
      ? `${player.jerseyNumber.trim() ? `#${player.jerseyNumber.trim()} ` : ''}${player.nickname.trim() || player.firstName.trim() || player.lastName.trim()}`
      : '';
  };
  const summaryInfractionLabel = FOUL_INFRACTION_OPTIONS.find(({ id }) => id === opponentInfraction)?.label;
  const summaryRestartLabel = RESTART_OPTIONS.find(({ id }) => id === foulRestartType)?.label;
  const summarySaveTypeLabel = SAVE_TYPE_OPTIONS.find(({ id }) => id === opponentSaveType)?.label;
  const summaryCardRecipientLabel = CARD_RECIPIENT_OPTIONS.find(({ id }) => id === opponentCardRecipientType)?.label;
  const showOpponentCoachChoices =
    (pendingSharedAction?.type === 'card' || (pendingSharedAction?.type === 'foul' && !!opponentCard)) &&
    expandedOpponentCardRecipient === 'coach';
  const chooseOpponentCardRecipientOption = (value: string) => {
    if (value === 'player') {
      setOpponentCardRecipientType('player');
      setExpandedOpponentCardRecipient(null);
      return;
    }
    setOpponentCardRecipientType((current) => current === 'player' ? null : current);
    setExpandedOpponentCardRecipient('coach');
  };
  const chooseOpponentStaffRecipient = (role: 'coach' | 'assistant-coach') => {
    setOpponentCardRecipientType(role);
    setExpandedOpponentCardRecipient(null);
    if (pendingSharedAction?.type === 'card') setOpponentActionPlayer(null);
    setExpandedOpponentChoiceId(pendingSharedAction?.type === 'foul'
      ? eligiblePlayers.length ? 'fouled-player' : 'restart-awarded'
      : null);
  };
  const summarySaveStancesLabel = SAVE_STANCE_OPTIONS.find(({ id }) => id === opponentSaveStances[0])?.label;
  const summaryTackleTypeLabel = TACKLE_TYPE_OPTIONS.find(({ id }) => id === opponentTackleType)?.label;
  const opponentEventSummary: EventSelectionSummaryRow[] = pendingSharedAction?.type === 'foul'
    ? [
        { id: 'infraction', label: 'Foul / violation', value: summaryInfractionLabel ?? 'Choose violation', complete: !!opponentInfraction, onChange: () => changeOpponentSelection('infraction') },
        ...(opponentInfraction === 'other' ? [{ id: 'description', label: 'Description', value: opponentInfractionNotes.trim() || 'Describe what happened', complete: !!opponentInfractionNotes.trim(), onChange: () => changeOpponentSelection('other-description', null) }] : []),
        { id: 'card', label: 'Card', value: opponentCard ? opponentCard === 'yellow' ? 'Yellow card' : 'Red card' : 'No card', complete: true, optional: true, onChange: () => changeOpponentSelection('foul-card') },
        ...(opponentCard ? [
          { id: 'card-recipient', label: 'Card recipient', value: summaryCardRecipientLabel ?? 'Choose recipient', complete: !!opponentCardRecipientType, onChange: () => changeOpponentSelection('foul-card-recipient') },
        ] : []),
        ...(eligiblePlayers.length
          ? [{ id: 'fouled', label: 'Our player fouled', value: playerSummaryName(foulVictimPlayerId) || 'Choose player', complete: !!foulVictimPlayerId, onChange: () => changeOpponentSelection('fouled-player') }]
          : []),
        { id: 'restart', label: 'Restart awarded', value: summaryRestartLabel ?? 'Choose restart', complete: !!foulRestartType, onChange: () => changeOpponentSelection('restart-awarded') },
        ...(eligiblePlayers.length
          ? [{ id: 'restart-taker', label: 'Restart taker', value: playerSummaryName(foulRestartTakerId) || 'Choose player', complete: !!foulRestartTakerId, onChange: () => changeOpponentSelection('restart-taker') }]
          : [{ id: 'restart-number', label: 'Restart taker #', value: foulRestartTakerNumber.trim() || 'Not entered', complete: !!foulRestartTakerNumber.trim(), optional: true, onChange: () => changeOpponentSelection('restart-number') }]),
        { id: 'player', label: 'Opponent player', value: opponentActionPlayer || 'Unassigned', complete: true, optional: true, onChange: () => changeOpponentSelection('opponent-player') },
      ]
    : [
        ...(pendingSharedAction?.type === 'shot' ? [
          {
            id: 'shot-target',
            label: 'Shot target',
            value: opponentShotPairedToSave ? 'On goal · paired save' : opponentShotTarget === null ? 'Optional' : opponentShotTarget ? 'On goal' : 'Off target',
            complete: true,
            optional: !opponentShotPairedToSave,
            ...(opponentShotPairedToSave ? {} : { onChange: () => changeOpponentSelection('shot-target') }),
          },
        ] : []),
        ...(pendingSharedAction?.type === 'card' ? [
          { id: 'card', label: 'Card', value: opponentCard ? opponentCard === 'yellow' ? 'Yellow card' : 'Red card' : 'Choose card', complete: !!opponentCard, onChange: () => changeOpponentSelection('card-color') },
          { id: 'card-recipient', label: 'Card recipient', value: summaryCardRecipientLabel ?? 'Choose recipient', complete: !!opponentCardRecipientType, onChange: () => changeOpponentSelection('card-recipient') },
          ...(opponentCardRecipientType === 'player' ? [
            { id: 'player', label: 'Player carded', value: opponentActionPlayer || 'Unassigned', complete: true, optional: true, onChange: () => changeOpponentSelection('opponent-player') },
          ] : []),
        ] : []),
        ...(pendingSharedAction?.type === 'good-save' ? [
          { id: 'save-type', label: 'Save technique', value: summarySaveTypeLabel ?? 'Optional', complete: true, optional: true, onChange: () => changeOpponentSelection('save-type') },
          { id: 'save-stance', label: 'Stance / movement', value: summarySaveStancesLabel ?? 'Optional', complete: true, optional: true, onChange: () => changeOpponentSelection('save-stance') },
        ] : []),
        ...(pendingSharedAction?.type === 'good-tackle' ? [
          { id: 'tackle-type', label: 'Tackle type', value: summaryTackleTypeLabel ?? 'Optional', complete: true, optional: true, onChange: () => changeOpponentSelection('tackle-type') },
        ] : []),
        ...(eligiblePlayers.length && (
          pendingSharedAction?.type === 'good-tackle' || pendingSharedAction?.type === 'interception'
        ) ? [
          {
            id: 'turnover-lost',
            label: 'Our player who lost possession',
            value: playerSummaryName(turnoverLostPlayerId) || 'Choose player',
            complete: !!turnoverLostPlayerId,
            onChange: () => changeOpponentSelection('turnover-lost'),
          },
        ] : []),
        ...(pendingSharedAction?.type === 'card' && (opponentCardRecipientType === 'coach' || opponentCardRecipientType === 'assistant-coach') ? [] : [
          { id: 'player', label: pendingSharedAction?.type === 'good-save' ? 'Goalkeeper' : 'Opponent player', value: opponentActionPlayer || 'Unassigned', complete: true, optional: true, onChange: () => changeOpponentSelection('opponent-player') },
        ]),
      ];
  const opponentFormComplete = pendingSharedAction?.type === 'card'
    ? !!opponentCard && !!opponentCardRecipientType
    : pendingSharedAction?.type === 'foul'
      ? !!opponentInfraction && (opponentInfraction !== 'other' || !!opponentInfractionNotes.trim()) &&
        !!foulRestartType && (!opponentCard || !!opponentCardRecipientType) &&
        (!eligiblePlayers.length || (!!foulVictimPlayerId && !!foulRestartTakerId))
      : (pendingSharedAction?.type === 'good-tackle' || pendingSharedAction?.type === 'interception')
        ? !eligiblePlayers.length || !!turnoverLostPlayerId
        : true;
  const opponentAddDisabled = (pendingSharedAction?.type === 'card' && !opponentCard) ||
    (pendingSharedAction?.type === 'card' && !opponentCardRecipientType) ||
    ((pendingSharedAction?.type === 'good-tackle' || pendingSharedAction?.type === 'interception') &&
      eligiblePlayers.length > 0 && !turnoverLostPlayerId) ||
    (pendingSharedAction?.type === 'foul' && (
      !opponentInfraction ||
      (opponentInfraction === 'other' && !opponentInfractionNotes.trim()) ||
      !foulRestartType ||
      (!!opponentCard && !opponentCardRecipientType) ||
      (eligiblePlayers.length > 0 && (!foulVictimPlayerId || !foulRestartTakerId))
    ));

  return {
    pendingOpponentSaveRef,
    goalModalVisible,
    setGoalModalVisible,
    goalRecordedAt,
    setGoalRecordedAt,
    goalScorerDefaultId,
    setGoalScorerDefaultId,
    lastShotPlayerId,
    setLastShotPlayerId,
    teamChoiceVisible,
    setTeamChoiceVisible,
    pendingSharedAction,
    setPendingSharedAction,
    opponentActionVisible,
    setOpponentActionVisible,
    opponentShotPairedToSave,
    setOpponentShotPairedToSave,
    opponentSavePairedToShot,
    setOpponentSavePairedToShot,
    ourShotPairedToSave,
    setOurShotPairedToSave,
    ourSavePairedToShot,
    setOurSavePairedToShot,
    opponentActionPlayer,
    setOpponentActionPlayer,
    turnoverLostPlayerId,
    setTurnoverLostPlayerId,
    opponentInfraction,
    setOpponentInfraction,
    expandedOpponentChoiceId,
    setExpandedOpponentChoiceId,
    foulPlayerBenchExpanded,
    setFoulPlayerBenchExpanded,
    opponentInfractionNotes,
    setOpponentInfractionNotes,
    opponentCard,
    setOpponentCard,
    opponentCardRecipientType,
    setOpponentCardRecipientType,
    expandedOpponentCardRecipient,
    setExpandedOpponentCardRecipient,
    opponentSaveType,
    setOpponentSaveType,
    opponentSaveStances,
    setOpponentSaveStances,
    opponentTackleType,
    setOpponentTackleType,
    opponentActionNotes,
    setOpponentActionNotes,
    opponentNotesExpanded,
    setOpponentNotesExpanded,
    opponentShotTarget,
    setOpponentShotTarget,
    foulVictimPlayerId,
    setFoulVictimPlayerId,
    foulRestartType,
    setFoulRestartType,
    foulRestartTakerId,
    setFoulRestartTakerId,
    foulRestartTakerNumber,
    setFoulRestartTakerNumber,
    opponentActionScrollRef,
    opponentSectionYs,
    actionRecordedAt,
    setActionRecordedAt,
    actionInitialPlayerId,
    setActionInitialPlayerId,
    actionRecordedMinute,
    setActionRecordedMinute,
    pendingShot,
    setPendingShot,
    pendingTeamShot,
    setPendingTeamShot,
    shotGoalSavedRef,
    shotResolutionSide,
    setShotResolutionSide,
    shotPromptVisible,
    setShotPromptVisible,
    actionType,
    setActionType,
    captureEventMoment,
    beginSharedAction,
    beginOpponentQuickAction,
    beginOurQuickAction,
    beginOurGoal,
    savePendingShotOnly,
    chooseSharedActionTeam,
    saveOpponentAction,
    closeOpponentAction,
    opponentProgressItems,
    opponentProgressSteps,
    opponentActiveProgressId,
    activeOpponentProgressIndex,
    opponentProgressIndex,
    opponentActionY,
    changeOpponentSelection,
    playerSummaryName,
    summaryInfractionLabel,
    summaryRestartLabel,
    summarySaveTypeLabel,
    summaryCardRecipientLabel,
    showOpponentCoachChoices,
    chooseOpponentCardRecipientOption,
    chooseOpponentStaffRecipient,
    summarySaveStancesLabel,
    summaryTackleTypeLabel,
    opponentEventSummary,
    opponentFormComplete,
    opponentAddDisabled,
  };
}
