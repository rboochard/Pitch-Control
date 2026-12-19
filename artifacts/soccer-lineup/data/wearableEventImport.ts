import { getMatchElapsedSeconds, getMatchOnField, isMatchInProgress, type GameDayMatch, type NewMatchAction, type OpponentMatchEvent, type SaveStance } from '@/data/gameday';
import type { WearableEvent } from '@/data/wearableSync';
import type { createMatchActions } from '@/store/squadMatchActions';
import type { SquadData } from '@/store/squadContextModel';

export type WearableActionHandlers = Pick<
  ReturnType<typeof createMatchActions>,
  | 'addGoal'
  | 'addMatchAction'
  | 'recordOpponentEvent'
  | 'recordSubstitutions'
  | 'resumeMatchClock'
  | 'selectMatch'
  | 'stopMatchClock'
> & {
  recordPracticeAttendance?: (
    sessionId: string,
    playerId: string,
    status: 'present' | 'absent' | 'excused',
    recordedAt: string,
  ) => void;
};

export type WearableImportData = Pick<SquadData, 'matches' | 'players'> & {
  practiceSessions?: SquadData['practiceSessions'];
};

export function importWearableEvent(
  event: WearableEvent,
  data: WearableImportData,
  actionHandlers: WearableActionHandlers,
): string | null {
  if (event.kind === 'practice-attendance') {
    const session = data.practiceSessions?.find((item) => item.id === event.practiceId);
    if (!session) {
      return 'The watch event is waiting for its practice session to be available on this phone.';
    }
    if (!event.playerId || !session.attendance.some((entry) => entry.playerId === event.playerId)) {
      return 'Choose a player from the practice roster in the watch app.';
    }
    if (!event.attendanceStatus) return 'Choose attendance in the watch app.';
    actionHandlers.recordPracticeAttendance?.(
      session.id,
      event.playerId,
      event.attendanceStatus,
      event.recordedAt,
    );
    return null;
  }
  const match = data.matches.find((item) => item.id === event.matchId);
  if (!match) return 'The watch event is waiting for its match to be available on this phone.';
  const recordedAt = event.recordedAt;
  const recordedMs = new Date(recordedAt).getTime();
  const minute = event.minute ?? Math.floor(getMatchElapsedSeconds(match, recordedMs) / 60);
  const baseId = `wear_${event.id}`;
  const hasId = (id: string) =>
    match.goals.some((entry) => entry.id === id) ||
    match.actions.some((entry) => entry.id === id) ||
    match.substitutions.some((entry) => entry.id === id) ||
    match.opponentEvents.some((entry) => entry.id === id);
  const ownPlayer = (id: string | null) => id
    ? data.players.find((player) => player.id === id &&
      !match.absentPlayerIds.includes(player.id))
    : undefined;
  const opponentDetails = (playerName: string | null = event.opponentPlayerName) => ({
    playerName,
  });
  const addAction = (
    type: NewMatchAction['type'],
    id: string,
    playerId: string,
    extra: Partial<NewMatchAction> = {},
  ) => hasId(id) ? null : actionHandlers.addMatchAction(
    match.id,
    { type, playerId, ...extra } as NewMatchAction,
    recordedAt,
    id,
  );
  const addOpponent = (
    type: OpponentMatchEvent['type'],
    id: string,
    details: Parameters<WearableActionHandlers['recordOpponentEvent']>[4] = {},
  ) => hasId(id) ? null : actionHandlers.recordOpponentEvent(
    match.id,
    type,
    recordedAt,
    minute,
    details,
    id,
    true,
  ) ? null : 'The match could not accept this event yet.';
  const recordGoal = (
    scorerId: string,
    assisterId: string | null = event.assisterPlayerId,
  ) => hasId(baseId) ? null : actionHandlers.addGoal(
    match.id,
    scorerId,
    assisterId,
    event.goalType ?? 'open-play',
    '',
    recordedAt,
    event.assistType,
    baseId,
  );
  const keeperId = event.keeperPlayerId ?? getMatchOnField(match)
    .find((entry) => entry.positionCode === 'GK')?.playerId ?? null;

  if (event.kind === 'clock') {
    if (event.clockAction === 'pause') {
      actionHandlers.stopMatchClock(match.id, event.clockReason ?? 'other', recordedMs);
    } else {
      actionHandlers.resumeMatchClock(match.id, recordedMs);
    }
    return null;
  }
  if (event.kind === 'match-selection') {
    actionHandlers.selectMatch(match.id);
    return null;
  }
  if (!isMatchInProgress(match.status) && match.status !== 'ended') {
    return 'Start the match on the phone before recording watch events.';
  }

  if (event.kind === 'substitution') {
    if (!event.playerOffId || !ownPlayer(event.playerOffId)) {
      return 'Choose an available player leaving the field in the watch app.';
    }
    if (!event.playerOnId || !ownPlayer(event.playerOnId)) {
      return 'Choose an available player entering the match in the watch app.';
    }
    return actionHandlers.recordSubstitutions(
      match.id,
      [{ playerOffId: event.playerOffId, playerOnId: event.playerOnId }],
      recordedMs,
      baseId,
    );
  }

  if (event.kind === 'good-pass') {
    const passer = ownPlayer(event.fromPlayerId);
    const receiver = ownPlayer(event.toPlayerId);
    if (!passer || !receiver) return 'Choose the passer and receiver from this roster.';
    if (passer.id === receiver.id) return 'The passer and receiver must be different players.';
    return hasId(baseId) ? null : actionHandlers.addMatchAction(
      match.id,
      { type: 'good-pass', fromPlayerId: passer.id, toPlayerId: receiver.id },
      recordedAt,
      baseId,
    );
  }

  if (event.kind === 'foul') {
    if (!event.infractionType) return 'Choose the foul or infraction in the watch app.';
    if (event.card && !event.cardRecipientType) return 'Choose who received the card in the watch app.';
    if (event.side === 'them') {
      return addOpponent('foul', baseId, {
        playerName: event.opponentPlayerName,
        infractionType: event.infractionType,
        card: event.card,
        cardRecipientType: event.cardRecipientType,
      });
    }
    if (!ownPlayer(event.actorPlayerId)) return 'Choose the player who committed the foul.';
    return hasId(baseId) ? null : actionHandlers.addMatchAction(
      match.id,
      {
        type: 'foul',
        playerId: event.actorPlayerId!,
        infractionType: event.infractionType,
        card: event.card,
        cardRecipientType: event.cardRecipientType,
      },
      recordedAt,
      baseId,
    );
  }

  if (event.kind === 'interception') {
    if (event.side === 'us') {
      if (!ownPlayer(event.actorPlayerId)) return 'Choose the player who made the interception.';
      return addAction('interception', baseId, event.actorPlayerId!);
    }
    const turnoverPlayer = ownPlayer(event.turnoverLostPlayerId);
    if (!turnoverPlayer) return 'Choose our player who lost possession in the watch app.';
    return addOpponent('interception', baseId, {
      playerName: event.opponentPlayerName,
      turnoverLostPlayerId: turnoverPlayer.id,
      turnoverLostPlayerName: turnoverPlayer.nickname.trim() ||
        turnoverPlayer.firstName.trim() || turnoverPlayer.lastName.trim() || 'Player',
    });
  }

  if (event.kind === 'goal') {
    if (event.side === 'them') {
      const shotError = addOpponent('shot', `${baseId}_shot`, {
        ...opponentDetails(),
        onTarget: true,
      });
      if (shotError) return shotError;
      return addOpponent('goal', `${baseId}_goal`);
    }
    if (!ownPlayer(event.actorPlayerId)) return 'Choose an available scorer in the watch app.';
    if (event.assisterPlayerId && !ownPlayer(event.assisterPlayerId)) {
      return 'The selected assister is no longer available on this roster.';
    }
    return recordGoal(event.actorPlayerId!);
  }

  if (event.kind === 'shot') {
    if (event.side === 'us') {
      if (event.outcome === 'goal') {
        if (!ownPlayer(event.actorPlayerId)) return 'Choose an available scorer in the watch app.';
        return recordGoal(event.actorPlayerId!);
      }
      if (!ownPlayer(event.actorPlayerId)) return 'Choose an available shooter in the watch app.';
      const shotError = addAction(
        'shot',
        `${baseId}_shot`,
        event.actorPlayerId!,
        { onTarget: event.outcome !== 'off-target' },
      );
      if (shotError) return shotError;
      return event.outcome === 'saved'
        ? addOpponent('good-save', `${baseId}_save`, {
          saveType: event.saveType,
          saveStances: event.saveStances as SaveStance[],
        })
        : null;
    }

    const shotError = addOpponent('shot', `${baseId}_shot`, {
      ...opponentDetails(),
      onTarget: event.outcome !== 'off-target',
    });
    if (shotError) return shotError;
    if (event.outcome === 'goal') return addOpponent('goal', `${baseId}_goal`);
    if (event.outcome === 'saved') {
      const keeper = ownPlayer(keeperId);
      if (!keeper) return 'Choose the goalkeeper in the watch app before saving this shot.';
      return addAction('good-save', `${baseId}_save`, keeper.id, {
        saveType: event.saveType,
        saveStances: event.saveStances as SaveStance[],
      });
    }
    return null;
  }

  if (event.kind === 'save') {
    if (event.side === 'us') {
      const keeper = ownPlayer(keeperId);
      if (!keeper) return 'Choose the goalkeeper in the watch app before recording a save.';
      const shotError = addOpponent('shot', `${baseId}_shot`, {
        ...opponentDetails(),
        onTarget: true,
      });
      if (shotError) return shotError;
      return addAction('good-save', baseId, keeper.id, {
        saveType: event.saveType,
        saveStances: event.saveStances as SaveStance[],
      });
    }
    if (!ownPlayer(event.actorPlayerId)) return 'Choose an available shooter in the watch app.';
    const shotError = addAction('shot', `${baseId}_shot`, event.actorPlayerId!, { onTarget: true });
    if (shotError) return shotError;
    return addOpponent('good-save', baseId, {
      saveType: event.saveType,
      saveStances: event.saveStances as SaveStance[],
    });
  }

  if (event.kind === 'tackle') {
    if (event.side === 'us') {
      if (!ownPlayer(event.actorPlayerId)) return 'Choose an available player for this tackle.';
      return addAction('good-tackle', baseId, event.actorPlayerId!, {
        tackleType: event.tackleType,
      });
    }
    return addOpponent('good-tackle', baseId, {
      ...opponentDetails(),
      tackleType: event.tackleType,
    });
  }

  if (event.kind === 'card') {
    if (event.side === 'them') {
      return addOpponent('card', baseId, {
        ...opponentDetails(),
        card: event.card,
        cardRecipientType: event.cardRecipientType,
      });
    }
    const recipientType = event.cardRecipientType ?? 'player';
    const recipientId = recipientType === 'player' ? event.actorPlayerId ?? '' : '';
    if (recipientType === 'player' && !ownPlayer(recipientId)) {
      return 'Choose an available player for this card.';
    }
    return addAction('card', baseId, recipientId, {
      card: event.card,
      cardRecipientType: recipientType,
    });
  }

  return 'This watch event type is not supported.';
}
