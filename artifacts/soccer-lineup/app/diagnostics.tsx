import { Feather } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { ScreenHeader, screenHeaderTopPadding } from '@/components/ScreenHeader';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { getScreenContentBottomPadding, MAX_SCREEN_CONTENT_WIDTH } from '@/constants/responsive';
import { useColors } from '@/hooks/useColors';
import {
  createDiagnosticsReport,
  resetPerformanceCounters,
  usePerformanceDiagnostics,
} from '@/data/performanceDiagnostics';
import { useSquadSelector } from '@/store/SquadContext';

function formatDuration(value: number) {
  return `${Math.round(value * 10) / 10} ms`;
}

function formatBytes(value: number) {
  if (value < 1024) return `${Math.round(value)} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(2)} MB`;
}

function formatAge(value: number) {
  if (value < 60_000) return `${Math.round(value / 1000)} sec`;
  if (value < 3_600_000) return `${Math.round(value / 60_000)} min`;
  if (value < 86_400_000) return `${(value / 3_600_000).toFixed(1)} hr`;
  return `${(value / 86_400_000).toFixed(1)} days`;
}

function MetricCard({
  title,
  rows,
  testID,
}: {
  title: string;
  rows: Array<[string, string]>;
  testID: string;
}) {
  const colors = useColors();
  return (
    <View
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
      testID={testID}
    >
      <Text style={[styles.cardTitle, { color: colors.foreground }]}>{title}</Text>
      {rows.map(([label, value]) => (
        <View key={label} style={styles.metricRow}>
          <Text style={[styles.metricLabel, { color: colors.mutedForeground }]}>{label}</Text>
          <Text style={[styles.metricValue, { color: colors.foreground }]}>{value}</Text>
        </View>
      ))}
    </View>
  );
}

export default function DiagnosticsScreen({ embedded = false }: { embedded?: boolean }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const diagnostics = usePerformanceDiagnostics();
  const currentCounts = useSquadSelector((data) => ({
    teamCount: data.savedTeams.length,
    activePlayerCount: data.players.length,
    activeMatchCount: data.matches.length,
    activePracticeCount: data.practiceSessions.length,
  }));
  const startup = diagnostics.startup;
  const persistence = diagnostics.persistence;
  const wearable = diagnostics.wearable;
  const waitingLabel = diagnostics.startupFailures > 0 ? 'Failed' : 'Waiting for load';
  const [exporting, setExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const exportDiagnostics = useCallback(async () => {
    setExporting(true);
    setExportNotice(null);
    try {
      const report = createDiagnosticsReport({
        platform: Platform.OS,
        platformVersion: String(Platform.Version),
      });
      const json = JSON.stringify(report, null, 2);
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const filename = `pitch-control-diagnostics-${stamp}.json`;
      if (Platform.OS === 'web') {
        const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setExportNotice(`Saved ${filename}.`);
      } else {
        const directory = FileSystem.cacheDirectory;
        if (!directory) throw new Error('This device does not have a writable file location.');
        const uri = `${directory}${filename}`;
        await FileSystem.writeAsStringAsync(uri, json, { encoding: 'utf8' });
        if (!(await Sharing.isAvailableAsync())) {
          throw new Error('File sharing is unavailable on this device.');
        }
        await Sharing.shareAsync(uri, {
          mimeType: 'application/json',
          dialogTitle: 'Export diagnostics',
          UTI: 'public.json',
        });
        setExportNotice('Diagnostics exported as JSON.');
      }
    } catch (error) {
      setExportNotice(
        error instanceof Error ? error.message : 'Could not export the diagnostics.',
      );
    } finally {
      setExporting(false);
    }
  }, []);

  const content = (
    <>
      {!embedded && <ScreenHeader title="Diagnostics" navigationMenu={false} />}
      <View style={[styles.notice, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
        <Feather name="shield" size={17} color={colors.primary} />
        <Text style={[styles.noticeText, { color: colors.secondaryForeground }]}>
          These counters stay in memory on this device and reset when the app closes. No player names,
          contact details, match notes, or event contents are collected or sent online.
        </Text>
      </View>

      <MetricCard
        title="Current dataset"
        testID="diagnostics-current-data"
        rows={[
          ['Saved teams', String(currentCounts.teamCount)],
          ['Active team players', String(currentCounts.activePlayerCount)],
          ['Active team matches', String(currentCounts.activeMatchCount)],
          ['Active team practices', String(currentCounts.activePracticeCount)],
        ]}
      />

      <MetricCard
        title="Launch snapshot"
        testID="diagnostics-startup"
        rows={[
          ['Storage read', startup ? formatDuration(startup.storageReadMs) : waitingLabel],
          ['App ready', startup?.readyDurationMs === null || !startup
            ? waitingLabel
            : formatDuration(startup.readyDurationMs)],
          ['Stored data read', startup ? formatBytes(startup.storageBytes) : '—'],
          ['Saved teams', startup ? String(startup.teamCount) : '—'],
          ['Active team players', startup ? String(startup.activePlayerCount) : '—'],
          ['Active team matches', startup ? String(startup.activeMatchCount) : '—'],
          ['Active team practices', startup ? String(startup.activePracticeCount) : '—'],
          ['Read failures', String(diagnostics.startupFailures)],
        ]}
      />

      <MetricCard
        title="Local saves"
        testID="diagnostics-persistence"
        rows={[
          ['Completed saves', String(persistence.saves)],
          ['Save failures', String(persistence.failures)],
          ['Updates combined', String(persistence.coalescedUpdates)],
          ['Last save time', formatDuration(persistence.lastDurationMs)],
          ['Slowest save', formatDuration(persistence.maxDurationMs)],
          ['Last serialized', formatDuration(persistence.lastSerializationMs)],
          ['Last encrypted', formatDuration(persistence.lastEncryptionMs)],
          ['Last storage write', formatDuration(persistence.lastStorageWriteMs)],
          ['Last bytes written', formatBytes(persistence.lastBytesWritten)],
          ['Total bytes written', formatBytes(persistence.totalBytesWritten)],
          ['Last changed data sections', String(persistence.lastSlicesWritten)],
          ['Last unchanged sections', String(persistence.lastSlicesSkipped)],
        ]}
      />

      <MetricCard
        title="Screen activity"
        testID="diagnostics-screen-activity"
        rows={[
          ['Lineup screen commits', String(diagnostics.screenCommits.Lineup)],
          ['Roster screen commits', String(diagnostics.screenCommits.Roster)],
          ['Game Day screen commits', String(diagnostics.screenCommits['Game Day'])],
        ]}
      />

      <MetricCard
        title="Watch sync"
        testID="diagnostics-watch-sync"
        rows={[
          ['Inbox checks', String(wearable.polls)],
          ['Inbox read failures', String(wearable.failures)],
          ['Events observed across checks', String(wearable.totalEventsSeen)],
          ['Current queue size', String(wearable.lastQueueSize)],
          ['Largest queue seen', String(wearable.largestQueueSize)],
          ['Oldest queued event', wearable.oldestEventAgeMs > 0
            ? formatAge(wearable.oldestEventAgeMs)
            : '—'],
          ['Last check duration', formatDuration(wearable.lastPollDurationMs)],
        ]}
      />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Export diagnostics as a JSON file"
        disabled={exporting}
        onPress={exportDiagnostics}
        style={[styles.resetButton, { backgroundColor: colors.accent, borderColor: colors.accent }]}
        testID="diagnostics-export"
      >
        {exporting ? (
          <ActivityIndicator size="small" color={colors.accentForeground} />
        ) : (
          <Feather name="download" size={16} color={colors.accentForeground} />
        )}
        <Text style={[styles.resetText, { color: colors.accentForeground }]}>
          {exporting ? 'Preparing file' : 'Export diagnostics'}
        </Text>
      </Pressable>
      {exportNotice ? (
        <Text
          style={[styles.exportNotice, { color: colors.mutedForeground }]}
          testID="diagnostics-export-notice"
        >
          {exportNotice}
        </Text>
      ) : null}

      <Pressable
        accessibilityRole="button"
        onPress={resetPerformanceCounters}
        style={[styles.resetButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
        testID="diagnostics-reset"
      >
        <Feather name="rotate-ccw" size={16} color={colors.foreground} />
        <Text style={[styles.resetText, { color: colors.foreground }]}>Reset counters</Text>
      </Pressable>
    </>
  );

  if (embedded) {
    return <View style={styles.embeddedContent} testID="performance-diagnostics-screen">{content}</View>;
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { maxWidth: MAX_SCREEN_CONTENT_WIDTH },
          {
            paddingTop: screenHeaderTopPadding(insets.top),
            paddingBottom: getScreenContentBottomPadding(Platform.OS === 'web', insets.bottom),
          },
        ]}
        testID="performance-diagnostics-screen"
      >
        {content}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: {
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingBottom: 112,
    gap: 12,
  },
  embeddedContent: { gap: 12 },
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderWidth: 1,
    borderRadius: 12,
  },
  noticeText: { flex: 1, fontSize: TEXT_SIZE.small, lineHeight: 19 },
  card: { padding: 14, gap: 9, borderWidth: 1, borderRadius: 14 },
  cardTitle: { fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.bold },
  metricRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  metricLabel: { flex: 1, fontSize: TEXT_SIZE.small },
  metricValue: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold, textAlign: 'right' },
  resetButton: {
    minHeight: 44,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
  },
  resetText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
  exportNotice: { fontSize: TEXT_SIZE.small, textAlign: 'center' },
});
