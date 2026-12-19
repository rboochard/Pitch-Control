import { Feather } from '@expo/vector-icons';
import React from 'react';
import { View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { formatIsoDate } from '@/data/dateFormat';
import { skillLabelForPractice, type PracticeSession } from '@/data/practices';
import { useColors } from '@/hooks/useColors';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import type { useSquad } from '@/store/SquadContext';
import { attendanceSummary, formatPracticeTime, sessionSkillKeys } from './practicesModel';
import { styles } from './practicesStyles';

type DateFormat = ReturnType<typeof useSquad>['dateFormat'];

// Memoized so list rows skip work when the screen re-renders for other state.
export const PracticeSessionCard = React.memo(function PracticeSessionCard({
  session,
  dateFormat,
  onEdit,
  onQuickLog,
}: {
  session: PracticeSession;
  dateFormat: DateFormat;
  onEdit: (sessionId: string) => void;
  onQuickLog: (sessionId: string) => void;
}) {
  const colors = useColors();
  const compactCardStyle = useCompactCardStyle();
  const skillKeys = sessionSkillKeys(session);
  const attendance = attendanceSummary(session);
  return (
    <View
      style={[
        compactCardStyle(styles.sessionCard),
        { backgroundColor: colors.card, borderColor: colors.border, width: '100%' },
        styles.sessionCardListItem,
      ]}
      testID={`practice-session-card-${session.id}`}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Edit practice ${formatIsoDate(session.date, dateFormat)}`}
        onPress={() => onEdit(session.id)}
        style={styles.sessionCardMain}
        testID={`practice-session-${session.id}`}
      >
        <View style={styles.sessionTopLine}>
          <View style={styles.sessionTitleGroup}>
            <Text style={[styles.sessionDate, { color: colors.primary }]}>
              {formatIsoDate(session.date, dateFormat)}
              {session.time ? ` · ${formatPracticeTime(session.time)}` : ''}
            </Text>
            <Text numberOfLines={1} style={[styles.sessionTitle, { color: colors.foreground }]}>
              {session.title.trim() || 'Practice'}
            </Text>
          </View>
          <Feather name="chevron-right" size={19} color={colors.mutedForeground} />
        </View>
        <Text style={[styles.sessionSummary, { color: colors.mutedForeground }]}>
          {attendance}
        </Text>
        {skillKeys.length ? (
          <Text numberOfLines={1} style={[styles.sessionSkills, { color: colors.primary }]}>
            Focus: {skillKeys.slice(0, 3).map(skillLabelForPractice).join(' · ')}
            {skillKeys.length > 3 ? ` +${skillKeys.length - 3}` : ''}
          </Text>
        ) : null}
        <View style={styles.sessionMetadata}>
          {session.drills.length ? (
            <Text style={[styles.metadataChip, { backgroundColor: colors.secondary, color: colors.foreground }]}>
              {session.drills.length} {session.drills.length === 1 ? 'drill' : 'drills'}
            </Text>
          ) : null}
          {session.observations.length ? (
            <Text style={[styles.metadataChip, { backgroundColor: colors.secondary, color: colors.foreground }]}>
              {session.observations.length} log {session.observations.length === 1 ? 'entry' : 'entries'}
            </Text>
          ) : null}
          {!session.drills.length && !session.observations.length ? (
            <Text style={[styles.attendanceOnly, { color: colors.mutedForeground }]}>Attendance only</Text>
          ) : null}
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Quick log for ${session.title.trim() || 'Practice'}`}
        onPress={() => onQuickLog(session.id)}
        style={[styles.sessionQuickLogButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
        testID={`practice-session-quick-log-${session.id}`}
      >
        <Feather name="plus" size={15} color={colors.primary} />
        <Text style={[styles.sessionQuickLogText, { color: colors.foreground }]}>Quick log</Text>
      </Pressable>
    </View>
  );
});
