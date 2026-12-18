import { Feather } from '@expo/vector-icons';
import React from 'react';
import { ScrollView, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { formatIsoDate } from '@/data/dateFormat';
import { getPracticeSkillHistory, localPracticeDate, PRACTICE_SKILL_RATINGS, type PracticeSession } from '@/data/practices';
import { useColors } from '@/hooks/useColors';
import type { useSquad } from '@/store/SquadContext';
import { formatPracticeTime, formatRecordedTime, practiceHistoryEntryKey } from './practicesModel';
import { styles } from './practicesStyles';

type Colors = ReturnType<typeof useColors>;
type DateFormat = ReturnType<typeof useSquad>['dateFormat'];
type SkillHistory = ReturnType<typeof getPracticeSkillHistory>;

export function RecordProgressAction({
  colors,
  practiceSessions,
  dateFormat,
  isChoosingProgressPractice,
  onToggleChoosing,
  onSelectSession,
  onAddPracticeFirst,
}: {
  colors: Colors;
  practiceSessions: PracticeSession[];
  dateFormat: DateFormat;
  isChoosingProgressPractice: boolean;
  onToggleChoosing: () => void;
  onSelectSession: (sessionId: string) => void;
  onAddPracticeFirst: () => void;
}) {
    const today = localPracticeDate();
    const selectableSessions = [...practiceSessions].sort((first, second) => {
      const firstIsPast = first.date <= today;
      const secondIsPast = second.date <= today;
      if (firstIsPast !== secondIsPast) return firstIsPast ? -1 : 1;
      if (firstIsPast) {
        return second.date.localeCompare(first.date) || (second.time ?? '').localeCompare(first.time ?? '');
      }
      return first.date.localeCompare(second.date) || (first.time ?? '').localeCompare(second.time ?? '');
    });

    return (
      <View style={styles.recordProgressGroup} testID="practice-record-progress">
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: isChoosingProgressPractice }}
          aria-expanded={isChoosingProgressPractice}
          onPress={onToggleChoosing}
          style={[
            styles.recordProgressButton,
            { backgroundColor: colors.secondary, borderColor: colors.border },
          ]}
          testID="practice-record-progress-toggle"
        >
          <Feather name="plus-circle" size={17} color={colors.primary} />
          <View style={styles.recordProgressCopy}>
            <Text style={[styles.recordProgressTitle, { color: colors.foreground }]}>Record check-in</Text>
            <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
              Choose a practice to attach it to
            </Text>
          </View>
          <Feather
            name={isChoosingProgressPractice ? 'chevron-up' : 'chevron-down'}
            size={16}
            color={colors.mutedForeground}
          />
        </Pressable>
        {isChoosingProgressPractice ? (
          <View style={[styles.recordPracticePicker, { backgroundColor: colors.card, borderColor: colors.border }]} testID="practice-record-practice-list">
            <Text style={[styles.recordPracticePickerTitle, { color: colors.mutedForeground }]}>Choose a practice</Text>
            {selectableSessions.length ? (
              <ScrollView
                style={styles.recordPracticeScroll}
                contentContainerStyle={styles.recordPracticeList}
                nestedScrollEnabled
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator
              >
                {selectableSessions.map((session) => (
                  <Pressable
                    key={session.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Record a check-in for ${formatIsoDate(session.date, dateFormat)}, ${session.title.trim() || 'Practice'}`}
                    onPress={() => onSelectSession(session.id)}
                    style={[
                      styles.recordPracticeOption,
                      { backgroundColor: colors.secondary, borderColor: colors.border },
                    ]}
                    testID={`practice-record-session-${session.id}`}
                  >
                    <View style={styles.sessionTitleGroup}>
                      <Text numberOfLines={1} style={[styles.sessionDate, { color: colors.primary }]}>
                        {formatIsoDate(session.date, dateFormat)}
                        {session.time ? ` · ${formatPracticeTime(session.time)}` : ''}
                      </Text>
                      <Text numberOfLines={1} style={[styles.recordPracticeOptionTitle, { color: colors.foreground }]}>
                        {session.title.trim() || 'Practice'}
                      </Text>
                    </View>
                    <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
                  </Pressable>
                ))}
              </ScrollView>
            ) : (
              <View style={styles.recordPracticeEmpty}>
                <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
                  Add a practice first, then record its check-ins.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={onAddPracticeFirst}
                  style={[
                    styles.recordPracticeAdd,
                    { backgroundColor: colors.secondary, borderColor: colors.border },
                  ]}
                  testID="practice-record-add-practice"
                >
                  <Feather name="plus" size={15} color={colors.primary} />
                  <Text style={[styles.overviewActionText, { color: colors.foreground }]}>Add practice</Text>
                </Pressable>
              </View>
            )}
          </View>
        ) : null}
      </View>
    );
}

type RecordProgressProps = React.ComponentProps<typeof RecordProgressAction>;

export function ProgressHistoryOptions({
  colors,
  practiceSessions,
  dateFormat,
  skillHistory,
  selectedHistoryIndex,
  onSelectHistory,
  recordProgressProps,
}: {
  colors: Colors;
  dateFormat: DateFormat;
  practiceSessions: PracticeSession[];
  skillHistory: SkillHistory;
  selectedHistoryIndex: number;
  onSelectHistory: (key: string) => void;
  recordProgressProps: RecordProgressProps;
}) {
  return (
    <View style={styles.progressHistoryMenu} testID="practice-progress-history-list">
      <RecordProgressAction {...recordProgressProps} />
      <View style={styles.sessionMenuHeading}>
        <Text style={[styles.overviewCardLabel, { color: colors.foreground }]}>Skill history</Text>
        <Text style={[styles.helperText, { color: colors.mutedForeground }]}>{skillHistory.length}</Text>
      </View>
      {skillHistory.length ? (
        skillHistory.map((entry, index) => {
          const selected = index === selectedHistoryIndex;
          const ratingLabel = PRACTICE_SKILL_RATINGS.find((option) => option.value === entry.rating)?.label;
          const session = practiceSessions.find((item) => item.id === entry.sessionId);
          return (
            <Pressable
              key={practiceHistoryEntryKey(entry, index)}
              accessibilityRole="button"
              accessibilityLabel={`${formatIsoDate(entry.date, dateFormat)}, ${entry.drillName || session?.title || 'Progress check'}, ${entry.rating ?? 'not rated'}`}
              accessibilityState={{ selected }}
              aria-pressed={selected}
              onPress={() => onSelectHistory(practiceHistoryEntryKey(entry, index))}
              style={[
                styles.progressHistoryOption,
                {
                  backgroundColor: selected ? colors.secondary : colors.card,
                  borderColor: selected ? colors.primary : colors.border,
                },
              ]}
              testID={`practice-progress-history-${index}`}
            >
              <Text numberOfLines={1} style={[styles.sessionDate, { color: colors.primary }]}>
                  {formatIsoDate(entry.date, dateFormat)}
                  {entry.recordedAt ? ` · ${formatRecordedTime(entry.recordedAt)}` : ''}
              </Text>
              <Text numberOfLines={2} style={[styles.sessionTitle, { color: colors.foreground }]}>
                {entry.drillName || session?.title || 'Progress check'}
              </Text>
              <View style={styles.progressHistoryOptionFooter}>
                <Text numberOfLines={1} style={[styles.helperText, styles.progressHistoryOptionCopy, { color: colors.mutedForeground }]}>
                  {ratingLabel ?? 'Not rated'}{entry.notes ? ` · ${entry.notes}` : ''}
                </Text>
                <Text style={[styles.historyRatingValue, styles.progressHistoryRating, { color: colors.primary }]}>
                  {entry.rating ?? '—'}
                </Text>
              </View>
            </Pressable>
          );
        })
      ) : (
        <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
          No progress checks match these filters.
        </Text>
      )}
    </View>
  );
}
