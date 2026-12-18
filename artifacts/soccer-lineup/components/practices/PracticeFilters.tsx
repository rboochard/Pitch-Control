import React from 'react';
import { View } from 'react-native';
import type { AttributeKey } from '@/data/squad';
import { skillLabelForPractice } from '@/data/practices';
import { ProgressFilterDropdown } from './PracticeSelector';
import type { ProgressFilter } from './practicesModel';
import { styles } from './practicesStyles';

type Colors = { foreground: string; mutedForeground: string; primary: string; card: string; border: string; secondary: string; destructive: string; background: string };

export function ProgressFilters({
  wideLayout,
  selectedPlayer,
  effectivePlayerId,
  playerChoices,
  openProgressFilter,
  setOpenProgressFilter,
  setSelectedPlayerId,
  setSelectedHistoryKey,
  effectiveSkillKey,
  skillChoices,
  setSelectedSkillKey,
}: {
  wideLayout: boolean;
  selectedPlayer: { name: string } | undefined;
  effectivePlayerId: string;
  playerChoices: { id: string; name: string; jerseyNumber: string }[];
  openProgressFilter: ProgressFilter | null;
  setOpenProgressFilter: React.Dispatch<React.SetStateAction<ProgressFilter | null>>;
  setSelectedPlayerId: (value: string) => void;
  setSelectedHistoryKey: (value: string | null) => void;
  effectiveSkillKey: AttributeKey | null;
  skillChoices: AttributeKey[];
  setSelectedSkillKey: (value: AttributeKey) => void;
}) {
  return (
    <View
      style={[styles.filterCard, wideLayout && styles.filterCardWide]}
      testID="practice-progress-filters"
    >
      <ProgressFilterDropdown
        title="Player"
        value={selectedPlayer?.name ?? 'Select player'}
        selectedValue={effectivePlayerId}
        options={playerChoices.map((player) => ({
          value: player.id,
          label: `${player.jerseyNumber ? `#${player.jerseyNumber} ` : ''}${player.name}`,
        }))}
        expanded={openProgressFilter === 'player'}
        onToggle={() => setOpenProgressFilter((current) => current === 'player' ? null : 'player')}
        onSelect={(value) => {
          setSelectedPlayerId(value);
          setSelectedHistoryKey(null);
          setOpenProgressFilter(null);
        }}
        testID="practice-history-player"
      />
      <ProgressFilterDropdown
        title="Skill"
        value={effectiveSkillKey ? skillLabelForPractice(effectiveSkillKey) : 'Select skill'}
        selectedValue={effectiveSkillKey ?? ''}
        options={skillChoices.map((skillKey) => ({
          value: skillKey,
          label: skillLabelForPractice(skillKey),
        }))}
        expanded={openProgressFilter === 'skill'}
        onToggle={() => setOpenProgressFilter((current) => current === 'skill' ? null : 'skill')}
        onSelect={(value) => {
          setSelectedSkillKey(value as AttributeKey);
          setSelectedHistoryKey(null);
          setOpenProgressFilter(null);
        }}
        testID="practice-history-skill"
      />
    </View>
  );
}
