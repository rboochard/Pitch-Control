import React from 'react';
import { View } from 'react-native';
import { AppText as Text } from '@/components/AppControls';
import { normalizeTeamWarmupPlan, TEAM_WARMUP_CATEGORIES, type TeamRecord, type TeamWarmupPlan } from '@/data/organizations';
import { useColors } from '@/hooks/useColors';
import { TeamWarmupCategoryInput } from './TeamWarmupCategoryInput';
import { styles } from './teamManagerStyles';

export function TeamWarmupSettings({
  team,
  colors,
  setTeamWarmupPlan,
}: {
  team: TeamRecord | undefined;
  colors: ReturnType<typeof useColors>;
  setTeamWarmupPlan: (teamId: string, warmupPlan: TeamWarmupPlan) => void;
}) {
  if (!team) return null;
  const plan = normalizeTeamWarmupPlan(team.warmupPlan);
  const activityCount = TEAM_WARMUP_CATEGORIES.reduce(
    (total, category) => total + plan[category.id].length,
    0,
  );
  return (
          <View style={styles.warmupEditor} testID="team-warmup-editor">
        <Text style={[styles.hint, { color: colors.mutedForeground }]}>
          Set the team’s usual pregame routine. Enter one activity per line; changes save when you leave a field.
        </Text>
        {TEAM_WARMUP_CATEGORIES.map((category) => (
          <TeamWarmupCategoryInput
            key={`${team.id}:${category.id}:${plan[category.id].join('\n')}`}
            teamId={team.id}
            category={category}
            activities={plan[category.id]}
            onSave={(teamId, categoryId, text) => {
              const nextPlan = normalizeTeamWarmupPlan(team.warmupPlan);
              nextPlan[categoryId] = text.split(/\r?\n/).map((activity) => activity.trim());
              setTeamWarmupPlan(teamId, nextPlan);
            }}
          />
        ))}
        <Text style={[styles.hint, { color: colors.mutedForeground }]} testID="team-warmup-count">
          {activityCount ? `${activityCount} default ${activityCount === 1 ? 'activity' : 'activities'}` : 'No defaults saved yet'}
        </Text>
      </View>
  );
}
