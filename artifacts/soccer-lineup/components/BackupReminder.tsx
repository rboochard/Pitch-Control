import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import {
  emptyBackupReminderState,
  hasBackupData,
  isBackupReminderDue,
  type BackupReminderState,
} from '@/data/backupReminder';
import {
  dismissBackupReminder,
  getCachedBackupReminderState,
  loadBackupReminderState,
  subscribeBackupReminder,
} from '@/data/backupReminderStore';
import { useColors } from '@/hooks/useColors';
import { useSquadSelection } from '@/store/SquadContext';

/**
 * Shows a small banner when data exists and no recent full backup is saved.
 * The close button hides it for 7 days. A completed full backup clears it.
 */
export function BackupReminder() {
  const colors = useColors();
  const {
    players,
    savedTeams,
    matches,
    practiceSessions,
    savedLineups,
    customFormations,
    clubs,
    teams,
    seasons,
    opponents,
  } = useSquadSelection([
    'players',
    'savedTeams',
    'matches',
    'practiceSessions',
    'savedLineups',
    'customFormations',
    'clubs',
    'teams',
    'seasons',
    'opponents',
  ] as const);
  const [state, setState] = useState<BackupReminderState>(() =>
    getCachedBackupReminderState() ?? emptyBackupReminderState());
  const [loaded, setLoaded] = useState(() => getCachedBackupReminderState() !== null);

  useEffect(() => {
    let active = true;
    const unsubscribe = subscribeBackupReminder((next) => {
      if (!active) return;
      setState(next);
      setLoaded(true);
    });
    void loadBackupReminderState().then((next) => {
      if (!active) return;
      setState(next);
      setLoaded(true);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const hasData = hasBackupData({
    players,
    savedTeams,
    matches,
    practiceSessions,
    savedLineups,
    customFormations,
    clubs,
    teams,
    seasons,
    opponents,
  });

  if (!loaded || !hasData || !isBackupReminderDue(state)) return null;

  const openBackupSettings = () => {
    router.push({ pathname: '/settings', params: { expand: 'data' } });
  };

  const dismiss = () => {
    void dismissBackupReminder();
  };

  return (
    <View
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
      testID="backup-reminder"
    >
      <View style={[styles.iconWrap, { backgroundColor: colors.secondary }]}>
        <Feather name="hard-drive" size={16} color={colors.primary} />
      </View>
      <View style={styles.copy}>
        <Text style={[styles.title, { color: colors.foreground }]}>Back up your team data</Text>
        <Text style={[styles.description, { color: colors.mutedForeground }]}>
          This data is only on this device. Save a full backup in case the device is lost or broken.
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open full backup settings"
        onPress={openBackupSettings}
        style={[styles.action, { backgroundColor: colors.primary }]}
        testID="backup-reminder-open"
      >
        <Text style={[styles.actionText, { color: colors.primaryForeground }]}>Back up</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss backup reminder for 7 days"
        accessibilityHint="The reminder comes back after 7 days."
        onPress={dismiss}
        hitSlop={8}
        style={styles.close}
        testID="backup-reminder-dismiss"
      >
        <Feather name="x" size={16} color={colors.mutedForeground} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderWidth: 1,
    borderRadius: 12,
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.semibold },
  description: { fontSize: TEXT_SIZE.small, lineHeight: 18 },
  action: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
  close: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
