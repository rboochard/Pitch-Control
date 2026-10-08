import React, { useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { Alert, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { useColors } from '@/hooks/useColors';
import { formationDisplayName } from '@/data/squad';
import { AGE_WEIGHT_PROFILE_OPTIONS } from '@/data/ageWeightProfiles';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { useSquad } from '@/store/SquadContext';
import { KitColors } from './KitColors';

export function TeamManager() {
  const colors = useColors();
  const {
    players,
    savedTeams,
    activeTeamId,
    ageGroup,
    setAgeGroup,
    saveTeam,
    loadTeam,
    deleteTeam,
  } = useSquad();
  const [name, setName] = useState('');
  const [issue, setIssue] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const activeTeam = savedTeams.find((team) => team.id === activeTeamId);
  const confirm = (title: string, message: string, action: () => void) => {
    if (Platform.OS === 'web') {
      if (window.confirm(`${title}\n${message}`)) action();
    } else {
      Alert.alert(title, message, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Confirm', onPress: action },
      ]);
    }
  };
  const save = (empty = false) => {
    const error = saveTeam(name, empty);
    setIssue(error);
    if (!error) setName('');
  };
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Pressable accessibilityRole="button" onPress={() => setExpanded(!expanded)} style={styles.row} testID="team-manager-toggle">
        <Feather name="folder" size={18} color={colors.primary} />
        <View style={styles.copy}>
          <Text style={[styles.title, { color: colors.foreground }]}>{activeTeam?.name ?? 'Current team'}</Text>
          <Text style={[styles.hint, { color: colors.mutedForeground }]}>
            {activeTeam ? 'Changes save automatically' : 'Save as a named team'} · {ageGroup ?? 'Default'} scoring · {savedTeams.length} saved
          </Text>
        </View>
        <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.mutedForeground} />
      </Pressable>
      {expanded ? (
        <View style={styles.details}>
          <Text style={[styles.hint, { color: colors.mutedForeground }]}>
            Save a copy of the current roster, formation, and lineup as a new team.
          </Text>
          <View style={styles.row}>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="New team name"
              placeholderTextColor={colors.mutedForeground}
              maxLength={36}
              returnKeyType="done"
              onSubmitEditing={() => save()}
              style={[styles.input, { color: colors.foreground, borderColor: colors.border }]}
              testID="team-name-input"
            />
            <Pressable accessibilityRole="button" accessibilityLabel="Save as new team" onPress={() => save()}
              style={[styles.save, { backgroundColor: colors.primary }]} testID="save-team">
              <Feather name="save" size={17} color={colors.primaryForeground} />
            </Pressable>
          </View>
          <Pressable accessibilityRole="button" onPress={() => save(true)} testID="create-empty-team">
            <Text style={[styles.title, { color: colors.primary }]}>Create an empty team with this name</Text>
          </Pressable>
          {issue ? <Text style={[styles.hint, { color: colors.destructive }]}>{issue}</Text> : null}
          <KitColors />
          <View style={[styles.ageCard, { backgroundColor: colors.background, borderColor: colors.border }]} testID="team-age-profile">
            <View style={styles.ageHeading}>
              <Text style={[styles.title, { color: colors.foreground }]}>Age group scoring</Text>
              <Text style={[styles.hint, { color: colors.mutedForeground }]}>
                This team uses the {ageGroup ?? 'default'} profile. Selecting an age range applies its position and formation weights to this team only.
              </Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.ageOptions}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: ageGroup === null }}
                onPress={() => setAgeGroup(null)}
                style={[
                  styles.ageOption,
                  {
                    backgroundColor: ageGroup === null ? colors.primary : colors.secondary,
                    borderColor: ageGroup === null ? colors.primary : colors.border,
                  },
                ]}
                testID="age-group-default"
              >
                <Text style={[styles.ageOptionText, { color: ageGroup === null ? colors.primaryForeground : colors.foreground }]}>
                  Default
                </Text>
              </Pressable>
              {AGE_WEIGHT_PROFILE_OPTIONS.map((option) => {
                const selected = ageGroup === option.id;
                return (
                  <Pressable
                    key={option.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${option.label}: ${option.description}`}
                    accessibilityState={{ selected }}
                    onPress={() => setAgeGroup(option.id)}
                    style={[
                      styles.ageOption,
                      {
                        backgroundColor: selected ? colors.primary : colors.secondary,
                        borderColor: selected ? colors.primary : colors.border,
                      },
                    ]}
                    testID={`age-group-${option.id}`}
                  >
                    <Text style={[styles.ageOptionText, { color: selected ? colors.primaryForeground : colors.foreground }]}>
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            {ageGroup ? (
              <Text style={[styles.hint, { color: colors.mutedForeground }]}>
                {AGE_WEIGHT_PROFILE_OPTIONS.find((option) => option.id === ageGroup)?.description}
              </Text>
            ) : null}
          </View>
          <ScrollView style={{ maxHeight: 230 }} keyboardShouldPersistTaps="handled">
            {savedTeams.map((team) => (
              <View key={team.id} style={[styles.teamRow, { borderTopColor: colors.border }]}>
                <Pressable accessibilityRole="button" style={styles.copy} testID={`load-team-${team.id}`}
                  onPress={() => {
                    if (!activeTeamId && players.length > 0) {
                      confirm('Switch teams?', 'Your unnamed roster will be replaced. Save it as a named team first if you want to keep it.', () => loadTeam(team.id));
                    } else {
                      loadTeam(team.id);
                    }
                  }}>
                  <Text style={[styles.title, { color: team.id === activeTeamId ? colors.primary : colors.foreground }]}>
                    {team.name}{team.id === activeTeamId ? ' · Open' : ''}
                  </Text>
                  <Text style={[styles.hint, { color: colors.mutedForeground }]}>
                    {team.players.length} players · {formationDisplayName(team.formationId)} · {team.ageGroup ?? 'Default'}
                  </Text>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${team.name}`}
                  style={styles.icon} testID={`delete-team-${team.id}`}
                  onPress={() => confirm('Delete saved team?', `${team.name} will be removed from saved teams. Other teams will not be changed.`, () => deleteTeam(team.id))}>
                  <Feather name="trash-2" size={16} color={colors.destructive} />
                </Pressable>
              </View>
            ))}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 15, padding: 13, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  copy: { flex: 1 },
  title: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  hint: { fontSize: TEXT_SIZE.small, lineHeight: 17, marginTop: 3 },
  details: { gap: 10 },
  ageCard: { borderWidth: 1, borderRadius: 12, padding: 11, gap: 9 },
  ageHeading: { gap: 2 },
  ageOptions: { flexDirection: 'row', gap: 7, paddingRight: 4 },
  ageOption: { minWidth: 56, minHeight: 38, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, borderWidth: 1, borderRadius: 10 },
  ageOptionText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  input: { flex: 1, height: 42, borderWidth: 1, borderRadius: 9, paddingHorizontal: 10, fontSize: 13 },
  save: { width: 42, height: 42, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  teamRow: { borderTopWidth: 1, flexDirection: 'row', alignItems: 'center', paddingVertical: 7 },
  icon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
});
