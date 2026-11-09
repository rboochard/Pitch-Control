import React, { useState } from 'react';
import { Alert, Modal, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { MODAL_SCRIM_COLOR } from '@/constants/colors';
import { formatSeasonRosterPath } from '@/data/organizations';
import { formationDisplayName } from '@/data/squad';
import { useColors } from '@/hooks/useColors';
import { selectableCardPalette, submenuTogglePalette } from '@/components/submenuChoicePalette';
import { useSquad, useSquadButtonSpacing } from '@/store/SquadContext';

export function TeamContextSwitcher({ showStatsShortcut = true }: { showStatsShortcut?: boolean }) {
  const colors = useColors();
  const router = useRouter();
  const buttonSpacing = useSquadButtonSpacing();
  const {
    players,
    savedTeams,
    activeTeamId,
    clubs,
    teams,
    seasons,
    loadTeam,
  } = useSquad();
  const [visible, setVisible] = useState(false);
  const activeRoster = savedTeams.find((roster) => roster.id === activeTeamId);
  const title = activeRoster
    ? formatSeasonRosterPath(activeRoster, clubs, teams, seasons)
    : savedTeams.length
      ? 'Choose a season roster'
      : 'Set up a team and season';
  const switcherPalette = submenuTogglePalette(colors, visible);

  const openSwitcher = () => {
    if (!savedTeams.length) {
      router.push('/teams');
      return;
    }
    setVisible(true);
  };

  const selectRoster = (rosterId: string) => {
    if (rosterId === activeTeamId) {
      setVisible(false);
      return;
    }
    const select = () => {
      loadTeam(rosterId);
      setVisible(false);
    };
    if (!activeTeamId && players.length > 0) {
      const message = 'Your current working roster will be replaced. Save it as a season roster first if you want to keep it.';
      if (Platform.OS === 'web') {
        if (window.confirm(`Switch season rosters?\n${message}`)) select();
      } else {
        Alert.alert('Switch season rosters?', message, [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Switch', onPress: select },
        ]);
      }
      return;
    }
    select();
  };

  const openTeamStats = () => {
    if (!activeRoster) return;
    router.push({
      pathname: '/stats',
      params: {
        scope: 'team',
        subview: 'total',
        seasonId: activeRoster.seasonId || undefined,
      },
    });
  };

  return (
    <>
      <View
        style={[
          styles.contextRow,
          showStatsShortcut && activeRoster ? styles.contextRowWithShortcut : styles.contextRowStandalone,
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={activeRoster ? `Switch season roster. Current: ${title}` : title}
          accessibilityState={{ expanded: visible }}
          aria-expanded={visible}
          onPress={openSwitcher}
          style={({ pressed }) => [
            styles.contextButton,
            showStatsShortcut && activeRoster ? styles.contextButtonWithShortcut : styles.contextButtonStandalone,
            buttonSpacing === 'compact' && styles.contextButtonCompact,
            buttonSpacing === 'standard' && styles.contextButtonStandard,
            {
              backgroundColor: switcherPalette.backgroundColor,
              borderColor: switcherPalette.borderColor,
              borderWidth: 1,
              opacity: pressed ? 0.84 : 1,
            },
          ]}
          testID="team-context-switcher"
        >
          <Feather name="folder" size={16} color={switcherPalette.iconColor} />
          <Text numberOfLines={1} style={[styles.contextTitle, { color: colors.foreground }]}>
            {title}
          </Text>
          {savedTeams.length ? (
            <Feather name={visible ? 'chevron-up' : 'chevron-down'} size={16} color={switcherPalette.chevronColor} />
          ) : (
            <Feather name="arrow-up-right" size={16} color={colors.mutedForeground} />
          )}
        </Pressable>
        {showStatsShortcut && activeRoster ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`View stats for ${title}`}
            onPress={openTeamStats}
            hitSlop={5}
            style={({ pressed }) => [
              styles.statsShortcut,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                opacity: pressed ? 0.68 : 1,
              },
            ]}
            testID="team-context-stats"
          >
            <Feather name="bar-chart-2" size={16} color={colors.primary} />
          </Pressable>
        ) : null}
      </View>

      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={() => setVisible(false)}
      >
        <View style={styles.overlay}>
          <Pressable
            accessibilityLabel="Close team selector"
            onPress={() => setVisible(false)}
            style={StyleSheet.absoluteFill}
          />
          <View style={[styles.sheet, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <View style={styles.sheetHeader}>
              <View style={styles.headerCopy}>
                <Text style={[styles.eyebrow, { color: colors.primary }]}>TEAM & SEASON</Text>
                <Text style={[styles.sheetTitle, { color: colors.foreground }]}>Switch roster</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close team selector"
                onPress={() => setVisible(false)}
                hitSlop={8}
                style={styles.closeButton}
              >
                <Feather name="x" size={20} color={colors.mutedForeground} />
              </Pressable>
            </View>
            <Text style={[styles.sheetHint, { color: colors.mutedForeground }]}>
              Each season roster keeps its own players, lineup, and match history.
            </Text>
            <ScrollView style={styles.rosterList} showsVerticalScrollIndicator={false}>
              {savedTeams.map((roster) => {
                const selected = roster.id === activeTeamId;
                const palette = selectableCardPalette(colors, selected);
                return (
                  <Pressable
                    key={roster.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => selectRoster(roster.id)}
                    style={[
                      styles.rosterOption,
                      { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                    ]}
                    testID={`team-context-option-${roster.id}`}
                  >
                    <View style={styles.rosterCopy}>
                      <Text numberOfLines={1} style={[styles.rosterTitle, { color: colors.foreground }]}>
                        {formatSeasonRosterPath(roster, clubs, teams, seasons)}
                      </Text>
                      <Text numberOfLines={1} style={[styles.rosterSummary, { color: colors.mutedForeground }]}>
                        {roster.name} · {roster.players.length} players · {formationDisplayName(roster.formationId)}
                      </Text>
                    </View>
                    {selected ? <Feather name="check-circle" size={18} color={colors.primary} /> : null}
                  </Pressable>
                );
              })}
            </ScrollView>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setVisible(false);
                router.push('/teams');
              }}
              style={[styles.manageButton, { borderColor: colors.border, backgroundColor: colors.card }]}
              testID="manage-teams"
            >
              <Feather name="edit-2" size={15} color={colors.primary} />
              <Text style={[styles.manageText, { color: colors.foreground }]}>Manage teams</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  contextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  contextRowWithShortcut: { width: '100%' },
  contextRowStandalone: { alignSelf: 'flex-start', maxWidth: '100%' },
  contextButton: {
    minHeight: 44,
    maxWidth: '100%',
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    justifyContent: 'center',
  },
  contextButtonWithShortcut: { flexGrow: 0, flexShrink: 1, minWidth: 0 },
  contextButtonStandalone: { alignSelf: 'flex-start' },
  contextButtonCompact: { paddingLeft: 15 },
  contextButtonStandard: { paddingLeft: 13 },
  contextTitle: { flexShrink: 1, fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold, textAlign: 'center' },
  statsShortcut: {
    width: 44,
    height: 44,
    borderWidth: 1,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: MODAL_SCRIM_COLOR,
  },
  sheet: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '78%',
    borderWidth: 1,
    borderRadius: 22,
    paddingTop: 17,
    paddingHorizontal: 18,
    paddingBottom: 18,
  },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerCopy: { gap: 3 },
  eyebrow: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 1.1 },
  sheetTitle: { fontSize: TEXT_SIZE.dialog, fontWeight: TEXT_WEIGHT.bold },
  closeButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  sheetHint: { fontSize: TEXT_SIZE.small, lineHeight: 18, marginTop: 5, marginBottom: 11 },
  rosterList: { flexGrow: 0, maxHeight: 390 },
  rosterOption: {
    minHeight: 54,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 8,
    marginBottom: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  rosterCopy: { flex: 1, minWidth: 0, gap: 2 },
  rosterTitle: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  rosterSummary: { fontSize: TEXT_SIZE.caption },
  manageButton: {
    minHeight: 42,
    marginTop: 4,
    borderWidth: 1,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  manageText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
});
