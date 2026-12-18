import { Feather } from '@expo/vector-icons';
import React, { useMemo } from 'react';
import { View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { EmptyStateCard } from '@/components/EmptyStateCard';
import { formatIsoDate } from '@/data/dateFormat';
import { localPracticeDate, PRACTICE_SKILL_RATINGS, skillLabelForPractice, type PracticeSession } from '@/data/practices';
import { useColors } from '@/hooks/useColors';
import { useSquad } from '@/store/SquadContext';
import { attendanceSummary, formatPracticeTime, recentPracticeChecks } from './practicesModel';
import { styles } from './practicesStyles';

export function OverviewPracticeCard({
  label,
  session,
  emptyMessage,
  dateFormat,
  wideLayout,
  onPress,
}: {
  label: string;
  session: PracticeSession | null;
  emptyMessage: string;
  dateFormat: ReturnType<typeof useSquad>['dateFormat'];
  wideLayout: boolean;
  onPress: (sessionId: string) => void;
}) {
  const colors = useColors();
  const content = (
    <>
      <View style={styles.overviewCardHeading}>
        <Text style={[styles.overviewCardLabel, { color: colors.mutedForeground }]}>{label}</Text>
        {session ? <Feather name="chevron-right" size={17} color={colors.mutedForeground} /> : null}
      </View>
      {session ? (
        <>
          <Text style={[styles.overviewDate, { color: colors.primary }]}>
            {formatIsoDate(session.date, dateFormat)}
            {session.time ? ` · ${formatPracticeTime(session.time)}` : ''}
          </Text>
          <Text numberOfLines={2} style={[styles.overviewSessionTitle, { color: colors.foreground }]}>
            {session.title.trim() || 'Practice'}
          </Text>
          <Text style={[styles.overviewMeta, { color: colors.mutedForeground }]}>{attendanceSummary(session)}</Text>
          <Text style={[styles.overviewMeta, { color: colors.mutedForeground }]}>
            {session.drills.length} {session.drills.length === 1 ? 'drill' : 'drills'} ·{' '}
            {session.observations.length} {session.observations.length === 1 ? 'log entry' : 'log entries'}
          </Text>
        </>
      ) : (
        <>
          <Text style={[styles.overviewSessionTitle, { color: colors.foreground }]}>{emptyMessage}</Text>
        </>
      )}
    </>
  );

  return session ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open ${label.toLowerCase()}: ${session.title.trim() || 'Practice'}, ${formatIsoDate(session.date, dateFormat)}`}
      onPress={() => onPress(session.id)}
      style={[
        styles.overviewPracticeCard,
        wideLayout && styles.overviewPracticeCardWide,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
      testID={`practice-overview-${label.toLowerCase().replaceAll(' ', '-')}`}
    >
      {content}
    </Pressable>
  ) : (
    <View
      style={[
        styles.overviewPracticeCard,
        wideLayout && styles.overviewPracticeCardWide,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
      testID={`practice-overview-${label.toLowerCase().replaceAll(' ', '-')}`}
    >
      {content}
    </View>
  );
}

export function CompactOverviewPractice({
  label,
  session,
  emptyMessage,
  dateFormat,
  onOpenSession,
  testID,
}: {
  label: string;
  session: PracticeSession | null;
  emptyMessage: string;
  dateFormat: ReturnType<typeof useSquad>['dateFormat'];
  onOpenSession: (sessionId: string) => void;
  testID: string;
}) {
  const colors = useColors();
  const content = (
    <>
      <Text style={[styles.overviewCompactLabel, { color: colors.mutedForeground }]}>{label}</Text>
      {session ? (
        <>
          <Text numberOfLines={1} style={[styles.overviewCompactDate, { color: colors.primary }]}>
            {formatIsoDate(session.date, dateFormat)}{session.time ? ` · ${formatPracticeTime(session.time)}` : ''}
          </Text>
          <Text numberOfLines={1} style={[styles.overviewCompactTitle, { color: colors.foreground }]}>
            {session.title.trim() || 'Practice'}
          </Text>
        </>
      ) : (
        <Text numberOfLines={1} style={[styles.overviewCompactTitle, { color: colors.foreground }]}>
          {emptyMessage}
        </Text>
      )}
    </>
  );
  const style = [
    styles.overviewCompactPractice,
    { backgroundColor: colors.secondary, borderColor: colors.border },
  ];
  return session ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open ${label.toLowerCase()}: ${session.title.trim() || 'Practice'}`}
      onPress={() => onOpenSession(session.id)}
      style={style}
      testID={testID}
    >
      {content}
    </Pressable>
  ) : (
    <View style={style} testID={testID}>{content}</View>
  );
}

export function PracticeOverview({
  sessions,
  selectedSession,
  dateFormat,
  wideLayout,
  compact,
  onOpenSession,
  onQuickLog,
  onAddPractice,
  onViewProgress,
}: {
  sessions: PracticeSession[];
  selectedSession: PracticeSession | null;
  dateFormat: ReturnType<typeof useSquad>['dateFormat'];
  wideLayout: boolean;
  compact: boolean;
  onOpenSession: (sessionId: string) => void;
  onQuickLog: (sessionId: string) => void;
  onAddPractice: () => void;
  onViewProgress: () => void;
}) {
  const colors = useColors();
  const today = localPracticeDate();
  const nextPractice = [...sessions]
    .filter((session) => session.date >= today)
    .sort((first, second) => first.date.localeCompare(second.date) || (first.time ?? '').localeCompare(second.time ?? ''))[0] ?? null;
  const recentPractice = [...sessions]
    .filter((session) => session.date < today)
    .sort((first, second) => second.date.localeCompare(first.date) || (second.time ?? '').localeCompare(first.time ?? ''))[0] ?? null;
  const checks = useMemo(() => recentPracticeChecks(sessions), [sessions]);
  const latestCheck = checks[0] ?? null;
  const selectedSkills = selectedSession
    ? [...new Set([
      ...selectedSession.drills.flatMap((drill) => drill.skillKeys),
      ...selectedSession.observations.flatMap((observation) =>
        observation.skillKey ? [observation.skillKey] : []),
    ])]
    : [];

  return (
    <View style={styles.practiceOverview} testID="practice-overview">
      <Text style={[styles.overviewHeading, { color: colors.foreground }]}>
        {selectedSession ? 'Selected Practice' : 'Practice Overview'}
      </Text>
      {compact ? !sessions.length ? (
        <View style={[styles.overviewCompactCard, { backgroundColor: colors.card, borderColor: colors.border }]} testID="practice-overview-compact-empty">
          <Text style={[styles.overviewCompactTitle, { color: colors.foreground }]}>No practices scheduled yet</Text>
          <Text style={[styles.overviewMeta, { color: colors.mutedForeground }]}>
            Start with attendance, then add drills and skill tracking when you need them.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={onAddPractice}
            style={[styles.overviewActionButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
            testID="practice-overview-add-empty"
          >
            <Feather name="plus" size={15} color={colors.primary} />
            <Text style={[styles.overviewActionText, { color: colors.foreground }]}>Add practice</Text>
          </Pressable>
        </View>
      ) : selectedSession ? (
        <View
          style={[styles.overviewCompactCard, { backgroundColor: colors.card, borderColor: colors.border }]}
          testID="practice-overview-compact-selected"
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Open selected practice: ${selectedSession.title.trim() || 'Practice'}, ${formatIsoDate(selectedSession.date, dateFormat)}`}
            onPress={() => onOpenSession(selectedSession.id)}
            style={styles.overviewCompactTap}
          >
            <View style={styles.overviewCardHeading}>
              <View style={styles.overviewSkillCopy}>
                <Text style={[styles.overviewCompactDate, { color: colors.primary }]}>
                  {formatIsoDate(selectedSession.date, dateFormat)}
                  {selectedSession.time ? ` · ${formatPracticeTime(selectedSession.time)}` : ''}
                </Text>
                <Text numberOfLines={1} style={[styles.overviewCompactTitle, { color: colors.foreground }]}>
                  {selectedSession.title.trim() || 'Practice'}
                </Text>
              </View>
              <Feather name="chevron-right" size={17} color={colors.mutedForeground} />
            </View>
            <Text style={[styles.overviewMeta, { color: colors.mutedForeground }]}>
              {attendanceSummary(selectedSession)} · {selectedSession.drills.length} {selectedSession.drills.length === 1 ? 'drill' : 'drills'} · {selectedSession.observations.length} {selectedSession.observations.length === 1 ? 'log entry' : 'log entries'}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Quick log activity for this practice"
            onPress={() => onQuickLog(selectedSession.id)}
            style={[styles.overviewActionButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
            testID="practice-overview-quick-log"
          >
            <Feather name="plus" size={15} color={colors.primary} />
            <Text style={[styles.overviewActionText, { color: colors.foreground }]}>Quick log</Text>
          </Pressable>
        </View>
      ) : (
        <View style={[styles.overviewCompactCard, { backgroundColor: colors.card, borderColor: colors.border }]} testID="practice-overview-compact-all">
          <View style={[styles.overviewCompactGrid, wideLayout && styles.overviewCompactGridWide]}>
            <CompactOverviewPractice
              label="Next practice"
              session={nextPractice}
              emptyMessage="No upcoming practice"
              dateFormat={dateFormat}
              onOpenSession={onOpenSession}
              testID="practice-overview-compact-next"
            />
            <CompactOverviewPractice
              label="Most recent"
              session={recentPractice}
              emptyMessage="No past practice yet"
              dateFormat={dateFormat}
              onOpenSession={onOpenSession}
              testID="practice-overview-compact-recent"
            />
          </View>
          {latestCheck ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`View recent skill progress for ${latestCheck.playerName}, ${skillLabelForPractice(latestCheck.skillKey)}`}
              onPress={onViewProgress}
              style={[styles.overviewCompactCheck, { backgroundColor: colors.secondary, borderColor: colors.border }]}
              testID="practice-overview-compact-progress"
            >
              <Feather name="trending-up" size={15} color={colors.primary} />
              <Text numberOfLines={1} style={[styles.overviewCompactCheckText, { color: colors.foreground }]}>
                Recent skill · {latestCheck.playerName} · {skillLabelForPractice(latestCheck.skillKey)} · {latestCheck.rating ?? '—'}
              </Text>
              <Feather name="chevron-right" size={15} color={colors.mutedForeground} />
            </Pressable>
          ) : (
            <Text style={[styles.overviewMeta, { color: colors.mutedForeground }]}>No skill check-ins yet.</Text>
          )}
        </View>
      ) : !sessions.length ? (
        <View style={styles.overviewEmptyGroup}>
          <EmptyStateCard
            icon="calendar"
            title="No practices scheduled yet"
            message="Start with attendance, then add drills and skill tracking when you need them."
            actionLabel="Add practice"
            onAction={onAddPractice}
            actionTestID="practice-overview-add-empty"
            variant="embedded"
          />
        </View>
      ) : selectedSession ? (
        <View style={[styles.overviewGrid, wideLayout && styles.overviewGridWide]}>
          <OverviewPracticeCard
            label="Practice details"
            session={selectedSession}
            emptyMessage=""
            dateFormat={dateFormat}
            wideLayout={wideLayout}
            onPress={onOpenSession}
          />
          <View style={[
            styles.overviewSkillCard,
            wideLayout && styles.overviewSkillCardWide,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]} testID="practice-overview-skills-card">
            <View style={styles.overviewCardHeading}>
              <Text style={[styles.overviewCardLabel, { color: colors.mutedForeground }]}>Skills tracked</Text>
              <Feather name="trending-up" size={16} color={colors.primary} />
            </View>
            {selectedSkills.length ? (
              selectedSkills.slice(0, 4).map((skillKey, index) => (
                <Text key={`${skillKey}-${index}`} style={[styles.overviewSkillName, { color: colors.foreground }]}>
                  {skillLabelForPractice(skillKey)}
                </Text>
              ))
            ) : (
              <Text style={[styles.overviewMeta, { color: colors.mutedForeground }]}>
                No skills are linked to this practice yet.
              </Text>
            )}
            <Pressable
              accessibilityRole="button"
              onPress={() => onQuickLog(selectedSession.id)}
              style={[styles.overviewActionButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
              testID="practice-overview-quick-log"
            >
              <Feather name="plus" size={15} color={colors.primary} />
              <Text style={[styles.overviewActionText, { color: colors.foreground }]}>Quick log</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={onViewProgress}
              style={[styles.overviewActionButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
              testID="practice-overview-view-progress"
            >
              <Feather name="trending-up" size={15} color={colors.primary} />
              <Text style={[styles.overviewActionText, { color: colors.foreground }]}>View progress</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <>
          <View style={[styles.overviewGrid, wideLayout && styles.overviewGridWide]}>
            <OverviewPracticeCard
              label="Next practice"
              session={nextPractice}
              emptyMessage="No upcoming practice"
              dateFormat={dateFormat}
              wideLayout={wideLayout}
              onPress={onOpenSession}
            />
            <OverviewPracticeCard
              label="Most recent practice"
              session={recentPractice}
              emptyMessage="No past practice yet"
              dateFormat={dateFormat}
              wideLayout={wideLayout}
              onPress={onOpenSession}
            />
          </View>
          <View style={[styles.overviewSkillCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.overviewCardHeading}>
              <View style={styles.overviewSkillHeadingCopy}>
                <Text style={[styles.overviewCardLabel, { color: colors.mutedForeground }]}>Recent skill checks</Text>
                <Text style={[styles.overviewMeta, { color: colors.mutedForeground }]}>
                  Latest recorded ratings across practices
                </Text>
              </View>
              <Feather name="trending-up" size={17} color={colors.primary} />
            </View>
            {checks.length ? (
              checks.map((check) => {
                const delta = check.rating !== null && check.previousRating !== null
                  ? check.rating - check.previousRating
                  : null;
                const ratingLabel = PRACTICE_SKILL_RATINGS.find((option) => option.value === check.rating)?.label;
                return (
                  <View key={check.id} style={styles.overviewCheckRow}>
                    <View style={styles.overviewSkillCopy}>
                      <Text numberOfLines={1} style={[styles.overviewSkillName, { color: colors.foreground }]}>
                        {check.playerName} · {skillLabelForPractice(check.skillKey)}
                      </Text>
                      <Text style={[styles.overviewMeta, { color: colors.mutedForeground }]}>
                        {formatIsoDate(check.date, dateFormat)}{ratingLabel ? ` · ${ratingLabel}` : ''}
                      </Text>
                    </View>
                    <Text style={[styles.overviewCheckRating, { color: colors.primary }]}>
                      {check.rating ?? '—'}
                    </Text>
                    {delta !== null ? (
                      <Text style={[
                        styles.overviewDelta,
                        { color: delta > 0 ? colors.primary : delta < 0 ? colors.destructive : colors.mutedForeground },
                      ]}>
                        {delta > 0 ? `+${delta}` : delta === 0 ? '—' : delta}
                      </Text>
                    ) : null}
                  </View>
                );
              })
            ) : (
              <Text style={[styles.overviewMeta, { color: colors.mutedForeground }]}>
                No skill check-ins yet. Add drills and optional ratings to track progress.
              </Text>
            )}
            <Pressable
              accessibilityRole="button"
              onPress={onViewProgress}
              style={[styles.overviewActionButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
              testID="practice-overview-view-progress"
            >
              <Feather name="trending-up" size={15} color={colors.primary} />
              <Text style={[styles.overviewActionText, { color: colors.foreground }]}>View progress</Text>
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}

