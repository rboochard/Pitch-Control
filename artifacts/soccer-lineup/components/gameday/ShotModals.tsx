import { Feather } from '@expo/vector-icons';
import { Modal, StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { getMatchGoalkeeperAtMoment } from '@/data/matchLineups';
import { CLOCK_PAUSE_REASONS, type ClockPauseReason, type GameDayMatch, type NewMatchAction } from '@/data/gameday';
import type { useColors } from '@/hooks/useColors';
import { styles } from './gamedayStyles';

type Colors = ReturnType<typeof useColors>;
type PendingShot = {
  matchId: string;
  eventId: string;
  recordedAt: string;
  minute: number;
  playerName: string | null;
  notes: string;
} | null;
type PendingTeamShot = {
  matchId: string;
  playerId: string;
  notes: string;
  recordedAt: string;
  minute: number;
} | null;

export function ShotPromptModal({
  visible,
  colors,
  pendingShot,
  onClose,
  onUpdateOpponentShotTarget,
  onSetShotResolutionSide,
  onSetPendingShot,
}: {
  visible: boolean;
  colors: Colors;
  pendingShot: PendingShot;
  onClose: () => void;
  onUpdateOpponentShotTarget: (matchId: string, eventId: string, onTarget: boolean) => void;
  onSetShotResolutionSide: (side: 'them' | 'us' | null) => void;
  onSetPendingShot: (shot: PendingShot) => void;
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.quickChoiceOverlay}>
        <View style={[styles.quickChoiceCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <View style={styles.sheetHeader}>
            <Text style={[styles.cardTitle, { color: colors.foreground }]}>Was the shot on target?</Text>
            <Pressable
              accessibilityLabel="Close shot target question"
              onPress={onClose}
              hitSlop={8}
            >
              <Feather name="x" size={20} color={colors.mutedForeground} />
            </Pressable>
          </View>
          <View style={styles.shotAnswerRow}>
            {[
              { value: true, label: 'On target' },
              { value: false, label: 'Off target' },
            ].map(({ value, label }) => (
              <Pressable
                key={label}
                accessibilityRole="button"
                onPress={() => {
                  if (pendingShot) onUpdateOpponentShotTarget(pendingShot.matchId, pendingShot.eventId, value);
                  onClose();
                  if (value) onSetShotResolutionSide('them');
                  else onSetPendingShot(null);
                }}
                style={[styles.shotAnswerButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                testID={`gameday-shot-${value ? 'on-target' : 'off-target'}`}
              >
                <Text style={[styles.actionButtonText, { color: colors.foreground }]}>{label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function ShotOutcomeModal({
  shotResolutionSide,
  colors,
  onClose,
  pendingShot,
  pendingTeamShot,
  matches,
  activeMatch,
  recordOpponentEvent,
  stopMatchClock,
  addMatchAction,
  beginOpponentQuickAction,
  beginOurQuickAction,
  setLastShotPlayerId,
  setActionRecordedAt,
  setActionRecordedMinute,
  setPendingShot,
  setPendingTeamShot,
  setGoalRecordedAt,
  setGoalScorerDefaultId,
  setGoalModalVisible,
  setShotResolutionSide,
}: {
  shotResolutionSide: 'them' | 'us' | null;
  colors: Colors;
  onClose: () => void;
  pendingShot: PendingShot;
  pendingTeamShot: PendingTeamShot;
  matches: GameDayMatch[];
  activeMatch: GameDayMatch | null;
  recordOpponentEvent: (
    matchId: string,
    type: 'goal' | 'shot' | 'good-save' | 'good-tackle' | 'foul' | 'card',
    recordedAt: string,
    minute: number,
    details?: Record<string, unknown>,
  ) => void;
  stopMatchClock: (matchId: string, reason: ClockPauseReason) => void;
  addMatchAction: (
    matchId: string,
    action: NewMatchAction,
    recordedAt?: string,
  ) => string | null;
  beginOpponentQuickAction: (
    type: 'shot' | 'good-save' | 'good-tackle' | 'card',
    eventMoment?: { recordedAt: string; minute: number },
    pairing?: { shotAlreadySaved?: boolean; saveAlreadyPaired?: boolean },
  ) => void;
  beginOurQuickAction: (
    type: 'shot' | 'good-save' | 'good-tackle' | 'card',
    eventMoment?: { recordedAt: string; minute: number },
    pairing?: { saveAlreadyPaired?: boolean; initialPlayerId?: string | null },
  ) => void;
  setLastShotPlayerId: (id: string | null) => void;
  setActionRecordedAt: (at: string | null) => void;
  setActionRecordedMinute: (minute: number | null) => void;
  setPendingShot: (shot: PendingShot) => void;
  setPendingTeamShot: (shot: PendingTeamShot) => void;
  setGoalRecordedAt: (at: string | null) => void;
  setGoalScorerDefaultId: (id: string | null) => void;
  setGoalModalVisible: (visible: boolean) => void;
  setShotResolutionSide: (side: 'them' | 'us' | null) => void;
}) {
  return (
    <Modal
      visible={shotResolutionSide !== null}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.quickChoiceOverlay}>
        <View style={[styles.quickChoiceCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <View style={styles.sheetHeader}>
            <Text style={[styles.cardTitle, { color: colors.foreground }]}>
              {shotResolutionSide === 'them' ? 'Opponent shot: outcome' : 'Our shot: outcome'}
            </Text>
            <Pressable accessibilityLabel="Close shot outcome" onPress={onClose} hitSlop={8}>
              <Feather name="x" size={20} color={colors.mutedForeground} />
            </Pressable>
          </View>
          <View style={styles.shotAnswerRow}>
            {[
              { value: 'goal', label: 'Goal' },
              { value: 'saved', label: shotResolutionSide === 'them' ? 'Saved by our keeper' : 'Saved by opponent' },
            ].map(({ value, label }) => (
              <Pressable
                key={value}
                accessibilityRole="button"
                onPress={() => {
                  if (shotResolutionSide === 'them' && pendingShot) {
                    const shotDetails = {
                      onTarget: true,
                      playerName: pendingShot.playerName,
                      notes: pendingShot.notes,
                    };
                    recordOpponentEvent(
                      pendingShot.matchId,
                      'shot',
                      pendingShot.recordedAt,
                      pendingShot.minute,
                      shotDetails,
                    );
                    if (value === 'goal') {
                      stopMatchClock(pendingShot.matchId, 'goal');
                      recordOpponentEvent(pendingShot.matchId, 'goal', pendingShot.recordedAt, pendingShot.minute, {
                        playerName: pendingShot.playerName,
                      });
                      setLastShotPlayerId(null);
                    } else {
                      setActionRecordedAt(pendingShot.recordedAt);
                      setActionRecordedMinute(pendingShot.minute);
                      const shotMatch = matches.find((match) => match.id === pendingShot.matchId);
                      const shotGoalkeeperId = shotMatch
                        ? getMatchGoalkeeperAtMoment(shotMatch, {
                          recordedAt: pendingShot.recordedAt,
                          minute: pendingShot.minute,
                        })
                        : null;
                      if (shotGoalkeeperId) {
                        addMatchAction(pendingShot.matchId, {
                          type: 'good-save',
                          playerId: shotGoalkeeperId,
                          saveType: null,
                          saveStances: [],
                          notes: '',
                        }, pendingShot.recordedAt);
                      } else {
                        beginOurQuickAction('good-save', {
                          recordedAt: pendingShot.recordedAt,
                          minute: pendingShot.minute,
                        }, { saveAlreadyPaired: true, initialPlayerId: shotGoalkeeperId });
                      }
                    }
                    setPendingShot(null);
                  } else if (shotResolutionSide === 'us' && pendingTeamShot) {
                    setLastShotPlayerId(pendingTeamShot.playerId);
                    if (value === 'goal') {
                      stopMatchClock(pendingTeamShot.matchId, 'goal');
                      setGoalRecordedAt(pendingTeamShot.recordedAt);
                      setGoalScorerDefaultId(pendingTeamShot.playerId);
                      setGoalModalVisible(true);
                      setShotResolutionSide(null);
                      return;
                    } else {
                      addMatchAction(pendingTeamShot.matchId, {
                        type: 'shot',
                        playerId: pendingTeamShot.playerId,
                        onTarget: true,
                        notes: pendingTeamShot.notes,
                      }, pendingTeamShot.recordedAt);
                      if (activeMatch?.id === pendingTeamShot.matchId && activeMatch.opponentRoster.length > 0) {
                        beginOpponentQuickAction('good-save', {
                          recordedAt: pendingTeamShot.recordedAt,
                          minute: pendingTeamShot.minute,
                        }, { saveAlreadyPaired: true });
                      } else {
                        recordOpponentEvent(
                          pendingTeamShot.matchId,
                          'good-save',
                          pendingTeamShot.recordedAt,
                          pendingTeamShot.minute,
                        );
                      }
                    }
                    setPendingTeamShot(null);
                  }
                  setShotResolutionSide(null);
                }}
                style={[styles.shotAnswerButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
              >
                <Text style={[styles.actionButtonText, { color: colors.foreground }]}>{label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function ClockPauseModal({
  visible,
  colors,
  activeMatch,
  onClose,
  onStopMatchClock,
}: {
  visible: boolean;
  colors: Colors;
  activeMatch: GameDayMatch | null;
  onClose: () => void;
  onStopMatchClock: (matchId: string, reason: ClockPauseReason) => void;
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <Pressable
          accessibilityLabel="Close clock stop options"
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <View style={[styles.matchSheet, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <View style={styles.sheetHeader}>
            <Text style={[styles.cardTitle, { color: colors.foreground }]}>Why stop the clock?</Text>
            <Pressable accessibilityLabel="Close clock stop options" onPress={onClose} hitSlop={8}>
              <Feather name="x" size={20} color={colors.mutedForeground} />
            </Pressable>
          </View>
          {CLOCK_PAUSE_REASONS.map((reason) => (
            <Pressable
              key={reason.id}
              accessibilityRole="button"
              onPress={() => {
                if (activeMatch) onStopMatchClock(activeMatch.id, reason.id);
                onClose();
              }}
              style={[styles.clockReasonOption, { backgroundColor: colors.card, borderColor: colors.border }]}
              testID={`gameday-clock-reason-${reason.id}`}
            >
              <Text style={[styles.actionButtonText, { color: colors.foreground }]}>{reason.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </Modal>
  );
}
