import { Feather } from '@expo/vector-icons';
import React from 'react';
import { View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { formatIsoDate } from '@/data/dateFormat';
import type { PracticeSession } from '@/data/practices';
import { useColors } from '@/hooks/useColors';
import { attendanceSummary, formatPracticeTime, sessionSkillKeys } from './practicesModel';
import { styles } from './practicesStyles';

type Colors = ReturnType<typeof useColors>;
type DateFormat = ReturnType<typeof import('@/store/SquadContext').useSquad>['dateFormat'];

export function PracticeSessionOptions({
  colors,
  dateFormat,
  filteredPracticeSessions,
  focusedPractice,
  includeSchedule = true,
  onOpenSchedule,
  onFocusPractice,
}: {
  colors: Colors;
  dateFormat: DateFormat;
  filteredPracticeSessions: PracticeSession[];
  focusedPractice: PracticeSession | null;
  includeSchedule?: boolean;
  onOpenSchedule: () => void;
  onFocusPractice: (sessionId: string) => void;
}) {
  return (
    <View style={styles.sessionMenuGroup}>
      {includeSchedule ? (
        <Pressable
          accessibilityRole="button"
          onPress={onOpenSchedule}
          style={[
            styles.scheduleAction,
            styles.scheduleActionWide,
            { backgroundColor: colors.secondary, borderColor: colors.border },
          ]}
          testID="practice-open-schedule"
        >
          <Feather name="repeat" size={16} color={colors.primary} />
          <Text style={[styles.scheduleActionText, { color: colors.foreground }]}>Schedule repeating practices</Text>
        </Pressable>
      ) : null}
      <View style={styles.sessionMenuHeading}>
        <Text style={[styles.overviewCardLabel, { color: colors.foreground }]}>Practices</Text>
        <Text style={[styles.helperText, { color: colors.mutedForeground }]}>{filteredPracticeSessions.length}</Text>
      </View>
      {filteredPracticeSessions.length ? (
        <View style={styles.sessionMenuList} testID="practice-session-list">
          {filteredPracticeSessions.map((session) => {
            const selected = focusedPractice?.id === session.id;
            const skillCount = sessionSkillKeys(session).length;
            return (
              <View key={session.id}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Show practice details: ${formatIsoDate(session.date, dateFormat)}, ${session.title.trim() || 'Practice'}`}
                  accessibilityState={{ selected }}
                  aria-pressed={selected}
                  onPress={() => onFocusPractice(session.id)}
                  style={[
                    styles.sessionMenuOption,
                    {
                      backgroundColor: selected ? colors.secondary : colors.card,
                      borderColor: selected ? colors.primary : colors.border,
                    },
                  ]}
                  testID={`practice-session-select-${session.id}`}
                >
                  <View style={styles.sessionTitleGroup}>
                    <Text numberOfLines={1} style={[styles.sessionDate, { color: colors.primary }]}>
                      {formatIsoDate(session.date, dateFormat)}
                      {session.time ? ` · ${formatPracticeTime(session.time)}` : ''}
                    </Text>
                    <Text numberOfLines={2} style={[styles.sessionTitle, { color: colors.foreground }]}>
                      {session.title.trim() || 'Practice'}
                    </Text>
                  </View>
                  <Text numberOfLines={2} style={[styles.sessionSummary, { color: colors.mutedForeground }]}>
                    {attendanceSummary(session)} · {session.drills.length} {session.drills.length === 1 ? 'drill' : 'drills'}
                    {skillCount ? ` · ${skillCount} ${skillCount === 1 ? 'skill' : 'skills'}` : ''}
                  </Text>
                  <Feather
                    name={selected ? 'check-circle' : 'chevron-right'}
                    size={16}
                    color={selected ? colors.primary : colors.mutedForeground}
                    style={styles.sessionMenuIndicator}
                  />
                </Pressable>
              </View>
            );
          })}
        </View>
      ) : (
        <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
          No practices match the current selection.
        </Text>
      )}
    </View>
  );
}

export function DrillPracticeOptions({
  colors,
  dateFormat,
  practiceSessions,
  selectedPracticeId,
  onSelectSession,
  onAddPracticeFirst,
}: {
  colors: Colors;
  dateFormat: DateFormat;
  practiceSessions: PracticeSession[];
  selectedPracticeId: string | null;
  onSelectSession: (sessionId: string) => void;
  onAddPracticeFirst: () => void;
}) {
  return (
    <View style={styles.drillPracticeOptions} testID="practice-drill-practice-options">
      <View style={styles.sessionMenuHeading}>
        <Text style={[styles.overviewCardLabel, { color: colors.foreground }]}>Practice to prepare</Text>
        <Text style={[styles.helperText, { color: colors.mutedForeground }]}>{practiceSessions.length}</Text>
      </View>
      <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
        Choose a session to review or set up its drills.
      </Text>
      {practiceSessions.length ? (
        <View style={styles.sessionMenuList}>
          {practiceSessions.map((session) => {
            const selected = selectedPracticeId === session.id;
            const skillCount = sessionSkillKeys(session).length;
            return (
              <Pressable
                key={session.id}
                accessibilityRole="button"
                accessibilityLabel={`Prepare drills for ${formatIsoDate(session.date, dateFormat)}, ${session.title.trim() || 'Practice'}`}
                accessibilityState={{ selected }}
                aria-pressed={selected}
                onPress={() => onSelectSession(session.id)}
                style={[
                  styles.drillPracticeOption,
                  {
                    backgroundColor: selected ? colors.secondary : colors.card,
                    borderColor: selected ? colors.primary : colors.border,
                  },
                ]}
                testID={`practice-drill-session-${session.id}`}
              >
                <View style={styles.sessionTitleGroup}>
                  <Text numberOfLines={1} style={[styles.sessionDate, { color: colors.primary }]}>
                    {formatIsoDate(session.date, dateFormat)}
                    {session.time ? ` · ${formatPracticeTime(session.time)}` : ''}
                  </Text>
                  <Text numberOfLines={1} style={[styles.sessionTitle, { color: colors.foreground }]}>
                    {session.title.trim() || 'Practice'}
                  </Text>
                  <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
                    {session.drills.length} {session.drills.length === 1 ? 'drill' : 'drills'}
                    {skillCount ? ` · ${skillCount} ${skillCount === 1 ? 'skill' : 'skills'}` : ''}
                    {' · '}{session.observations.length} {session.observations.length === 1 ? 'check-in' : 'check-ins'}
                  </Text>
                </View>
                {selected ? <Feather name="check-circle" size={17} color={colors.primary} /> : null}
              </Pressable>
            );
          })}
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={onAddPracticeFirst}
          style={[styles.overviewActionButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
          testID="practice-drill-add-practice"
        >
          <Feather name="plus" size={15} color={colors.primary} />
          <Text style={[styles.overviewActionText, { color: colors.foreground }]}>Add a practice first</Text>
        </Pressable>
      )}
    </View>
  );
}
