import { Feather } from '@expo/vector-icons';
import { Alert, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { EventProgress } from '@/components/EventProgress';
import { contentCardPalette } from '@/components/surfacePalette';
import { submenuTogglePalette } from '@/components/submenuChoicePalette';
import { formatDateTime, type AppDateFormat } from '@/data/dateFormat';
import type { GameDayMatch } from '@/data/gameday';
import type { WearableSyncIssue } from '@/data/wearableSync';
import type { useColors } from '@/hooks/useColors';
import { styles } from './gamedayStyles';

type Colors = ReturnType<typeof useColors>;

export function WatchSyncIssuesPanel({
  colors,
  dateFormat,
  matches,
  wearableSyncIssues,
  watchSyncExpanded,
  onToggleExpanded,
  allWatchSyncIssuesVisible,
  onToggleAllVisible,
}: {
  colors: Colors;
  dateFormat: AppDateFormat;
  matches: GameDayMatch[];
  wearableSyncIssues: WearableSyncIssue[];
  watchSyncExpanded: boolean;
  onToggleExpanded: () => void;
  allWatchSyncIssuesVisible: boolean;
  onToggleAllVisible: () => void;
}) {
  if (!wearableSyncIssues.length) return null;
  const watchSyncPalette = submenuTogglePalette(colors, watchSyncExpanded);
  return (
    <View
      style={[styles.watchSyncCard, contentCardPalette(colors)]}
      testID="gameday-watch-sync-issues"
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: watchSyncExpanded }}
        onPress={onToggleExpanded}
        style={[
          styles.watchSyncHeader,
          {
            backgroundColor: watchSyncPalette.backgroundColor,
            borderColor: watchSyncPalette.borderColor,
            borderWidth: 1,
            borderRadius: 10,
            paddingHorizontal: 8,
          },
        ]}
      >
        <View style={styles.watchSyncHeaderText}>
          <Text style={[styles.watchSyncTitle, { color: colors.foreground }]}>
            Watch Sync · {wearableSyncIssues.length} need attention
          </Text>
          <Text style={[styles.watchSyncHint, { color: colors.mutedForeground }]}>
            Events are kept on the watch until the phone accepts them.
          </Text>
        </View>
        <Feather name={watchSyncExpanded ? 'chevron-up' : 'chevron-down'} size={18} color={watchSyncPalette.chevronColor} />
      </Pressable>
      {watchSyncExpanded ? (
        <View style={styles.watchSyncIssues}>
          {(allWatchSyncIssuesVisible ? wearableSyncIssues : wearableSyncIssues.slice(0, 5)).map((issue) => {
            const issueMatch = issue.matchId
              ? matches.find((match) => match.id === issue.matchId)
              : null;
            const matchLabel = issue.kind === 'practice-attendance'
              ? 'Practice session'
              : issueMatch
                ? `${issueMatch.opponentName.trim() || 'Opponent'} · ${issueMatch.status.replace(/-/g, ' ')}`
                : issue.matchId
                  ? `Match not found on phone · ${issue.matchId.slice(0, 8)}`
                  : 'Match not identified';
            const eventLabel = issue.kind === 'good-pass'
              ? 'Key pass'
              : issue.kind === 'practice-attendance'
                ? 'Practice attendance'
                : issue.kind.replace(/-/g, ' ');
            const eventTime = issue.recordedAt && Number.isFinite(Date.parse(issue.recordedAt))
              ? formatDateTime(issue.recordedAt, dateFormat)
              : null;
            return (
              <View key={issue.key} style={[styles.watchSyncIssue, { borderTopColor: colors.border }]}>
                <Text style={[styles.watchSyncIssueTitle, { color: colors.foreground }]}>
                  {eventLabel}{eventTime ? ` · ${eventTime}` : ''}
                </Text>
                <Text style={[styles.watchSyncHint, { color: colors.mutedForeground }]}>
                  For: {matchLabel}
                </Text>
                <Text style={[styles.watchSyncReason, { color: colors.foreground }]}>
                  {issue.reason}
                </Text>
              </View>
            );
          })}
          {wearableSyncIssues.length > 5 ? (
            <Pressable
              accessibilityRole="button"
              onPress={onToggleAllVisible}
              style={styles.watchSyncMore}
            >
              <Text style={[styles.watchSyncMoreText, { color: colors.primary }]}>
                {allWatchSyncIssuesVisible
                  ? 'Show fewer events'
                  : `Show all ${wearableSyncIssues.length} events`}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export function WatchSyncReviewPanel({
  colors,
  dateFormat,
  matches,
  wearableSyncReviewRequired,
  wearableSyncReviewItems,
  selectedWatchSyncReviewIds,
  onSelectedIdsChange,
  allWatchSyncReviewVisible,
  onToggleAllVisible,
  onApprove,
  onDiscard,
}: {
  colors: Colors;
  dateFormat: AppDateFormat;
  matches: GameDayMatch[];
  wearableSyncReviewRequired: boolean;
  wearableSyncReviewItems: WearableSyncIssue[];
  selectedWatchSyncReviewIds: string[];
  onSelectedIdsChange: (updater: (current: string[]) => string[]) => void;
  allWatchSyncReviewVisible: boolean;
  onToggleAllVisible: () => void;
  onApprove: (ids: string[]) => void;
  onDiscard: (ids: string[]) => Promise<number>;
}) {
  if (!wearableSyncReviewRequired) return null;
  const importableIds = wearableSyncReviewItems
    .filter((issue) => issue.canImport && issue.eventId)
    .map((issue) => issue.eventId as string);
  const allImportableSelected = importableIds.length > 0 &&
    importableIds.every((id) => selectedWatchSyncReviewIds.includes(id));
  return (
    <View
      style={[styles.watchSyncCard, contentCardPalette(colors)]}
      testID="gameday-watch-sync-review"
    >
      <Text style={[styles.watchSyncTitle, { color: colors.foreground }]}>
        Review {wearableSyncReviewItems.length} queued watch events
      </Text>
      <EventProgress
        title="Watch event review"
        steps={['Review', 'Select', 'Finish']}
        activeIndex={selectedWatchSyncReviewIds.length > 0 ? 1 : 0}
      />
      <Text style={[styles.watchSyncHint, { color: colors.mutedForeground }]}>
        Choose which older events to import. Unchecked events stay on the watch; new events sync automatically.
      </Text>
      <View style={styles.watchSyncIssues}>
        {(allWatchSyncReviewVisible ? wearableSyncReviewItems : wearableSyncReviewItems.slice(0, 5)).map((issue) => {
          const issueMatch = issue.matchId
            ? matches.find((match) => match.id === issue.matchId)
            : null;
          const matchLabel = issueMatch
            ? `${issueMatch.opponentName.trim() || 'Opponent'} · ${issueMatch.status.replace(/-/g, ' ')}`
            : issue.matchId
              ? `Match not found on phone · ${issue.matchId.slice(0, 8)}`
              : 'Match not identified';
          const eventLabel = issue.kind === 'good-pass'
            ? 'Key pass'
            : issue.kind.replace(/-/g, ' ');
          const eventTime = issue.recordedAt && Number.isFinite(Date.parse(issue.recordedAt))
            ? formatDateTime(issue.recordedAt, dateFormat)
            : null;
          const selected = issue.eventId !== null &&
            selectedWatchSyncReviewIds.includes(issue.eventId);
          return (
            <View key={issue.key} style={[styles.watchSyncIssue, { borderTopColor: colors.border }]}>
              <View style={styles.watchSyncReviewTitleRow}>
                <Text style={[styles.watchSyncIssueTitle, { color: colors.foreground, flex: 1 }]}>
                  {eventLabel}{eventTime ? ` · ${eventTime}` : ''}
                </Text>
                {issue.canImport && issue.eventId ? (
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected }}
                    accessibilityLabel={`${selected ? 'Remove' : 'Select'} ${eventLabel} for import`}
                    onPress={() => onSelectedIdsChange((current) =>
                      selected
                        ? current.filter((id) => id !== issue.eventId)
                        : [...current, issue.eventId as string],
                    )}
                    style={[
                      styles.watchSyncSelect,
                      { borderColor: selected ? colors.primary : colors.border },
                      selected ? { backgroundColor: colors.primary } : null,
                    ]}
                  >
                    <Text style={[
                      styles.watchSyncSelectText,
                      { color: selected ? colors.primaryForeground : colors.foreground },
                    ]}>{selected ? '✓' : ''}</Text>
                  </Pressable>
                ) : null}
              </View>
              {issue.summary ? (
                <Text style={[styles.watchSyncReason, { color: colors.foreground }]}>{issue.summary}</Text>
              ) : null}
              <Text style={[styles.watchSyncHint, { color: colors.mutedForeground }]}>For: {matchLabel}</Text>
              <Text style={[styles.watchSyncHint, { color: colors.mutedForeground }]}>{issue.reason}</Text>
            </View>
          );
        })}
        {wearableSyncReviewItems.length > 5 ? (
          <Pressable
            accessibilityRole="button"
            onPress={onToggleAllVisible}
            style={styles.watchSyncMore}
          >
            <Text style={[styles.watchSyncMoreText, { color: colors.primary }]}>
              {allWatchSyncReviewVisible
                ? 'Show fewer events'
                : `Show all ${wearableSyncReviewItems.length} events`}
            </Text>
          </Pressable>
        ) : null}
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => onSelectedIdsChange((current) =>
          allImportableSelected ? [] : importableIds,
        )}
        style={styles.watchSyncMore}
      >
        <Text style={[styles.watchSyncMoreText, { color: colors.primary }]}>
          {allImportableSelected ? 'Clear selection' : 'Select all importable'}
        </Text>
      </Pressable>
      {selectedWatchSyncReviewIds.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Discard ${selectedWatchSyncReviewIds.length} selected queued events`}
          onPress={() => Alert.alert(
            `Discard ${selectedWatchSyncReviewIds.length} queued event${selectedWatchSyncReviewIds.length === 1 ? '' : 's'}?`,
            'These events will be permanently removed from the watch and will not be added to match stats.',
            [
              { text: 'Keep events', style: 'cancel' },
              {
                text: 'Discard',
                style: 'destructive',
                onPress: () => {
                  void onDiscard(selectedWatchSyncReviewIds)
                    .then((discardedCount) => {
                      onSelectedIdsChange(() => []);
                      Alert.alert(
                        'Queued events discarded',
                        `${discardedCount} event${discardedCount === 1 ? '' : 's'} removed from the watch.`,
                      );
                    })
                    .catch((error: unknown) => {
                      Alert.alert(
                        'Could not discard all events',
                        error instanceof Error ? error.message : 'The selected events remain queued on the watch.',
                      );
                    });
                },
              },
            ],
          )}
          style={[
            styles.watchSyncApprove,
            styles.watchSyncDiscard,
            { borderColor: colors.destructive },
          ]}
          testID="gameday-watch-sync-discard"
        >
          <Feather name="trash-2" size={15} color={colors.destructive} />
          <Text style={[styles.watchSyncApproveText, { color: colors.destructive }]}>
            Discard {selectedWatchSyncReviewIds.length} selected
          </Text>
        </Pressable>
      ) : null}
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          onApprove(selectedWatchSyncReviewIds);
          onSelectedIdsChange(() => []);
        }}
        style={[
          styles.watchSyncApprove,
          {
            backgroundColor: colors.primary,
            borderColor: colors.primary,
          },
        ]}
        testID="gameday-watch-sync-approve"
      >
        <Text style={[styles.watchSyncApproveText, { color: colors.primaryForeground }]}>
          {selectedWatchSyncReviewIds.length > 0
            ? `Import ${selectedWatchSyncReviewIds.length} selected and continue sync`
            : 'Leave queued and continue sync'}
        </Text>
      </Pressable>
    </View>
  );
}
