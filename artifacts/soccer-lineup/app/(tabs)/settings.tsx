import React from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { useSquad } from '@/store/SquadContext';

export default function SettingsScreen() {
  const colors = useColors();
  const {
    darkMode,
    setDarkMode,
    keeperAtTop,
    setKeeperAtTop,
    activeTeamId,
    savedTeams,
  } = useSquad();
  const activeTeam = savedTeams.find((team) => team.id === activeTeamId);

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      testID="settings-screen"
    >
      <View style={styles.heading}>
        <Text style={[styles.eyebrow, { color: colors.primary }]}>PITCH CONTROL</Text>
        <Text style={[styles.title, { color: colors.foreground }]}>Settings</Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          Appearance and field preferences.
        </Text>
      </View>

      <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Appearance</Text>
        <View style={styles.settingRow}>
          <View style={styles.settingCopy}>
            <Text style={[styles.settingTitle, { color: colors.foreground }]}>Dark mode</Text>
            <Text style={[styles.description, { color: colors.mutedForeground }]}>
              Use the dark color theme throughout the app.
            </Text>
          </View>
          <Switch
            accessibilityLabel="Dark mode"
            testID="dark-mode-toggle"
            value={darkMode}
            onValueChange={setDarkMode}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor={colors.foreground}
          />
        </View>
      </View>

      <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Lineup</Text>
        <Text style={[styles.description, { color: colors.mutedForeground }]}>
          {activeTeam ? `${activeTeam.name} · ` : ''}These settings follow the selected team and saved lineup.
        </Text>
        <View style={styles.orientationRow}>
          <View style={styles.settingCopy}>
            <Text style={[styles.settingTitle, { color: colors.foreground }]}>Field orientation</Text>
            <Text style={[styles.description, { color: colors.mutedForeground }]}>
              Goalkeeper is currently at the {keeperAtTop ? 'top' : 'bottom'} of the field.
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Flip field"
            testID="flip-field"
            onPress={() => setKeeperAtTop(!keeperAtTop)}
            style={[styles.flipButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
          >
            <Text style={[styles.flipButtonText, { color: colors.foreground }]}>Flip field</Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 18, paddingTop: 22, paddingBottom: 112, gap: 18 },
  heading: { gap: 5, marginBottom: 2 },
  eyebrow: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 1.4 },
  title: { fontSize: 28, lineHeight: 34, fontWeight: TEXT_WEIGHT.bold },
  subtitle: { fontSize: TEXT_SIZE.body, lineHeight: 21 },
  section: { padding: 16, borderWidth: 1, borderRadius: 16, gap: 14 },
  sectionTitle: { fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.bold },
  settingRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14 },
  orientationRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14 },
  settingCopy: { flex: 1, gap: 4 },
  settingTitle: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.semibold },
  description: { fontSize: TEXT_SIZE.small, lineHeight: 19 },
  flipButton: { minHeight: 40, paddingHorizontal: 13, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderRadius: 10 },
  flipButtonText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
});
