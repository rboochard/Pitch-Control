import { Feather } from '@expo/vector-icons';
import { FlatList, Modal, StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { selectableCardPalette } from '@/components/submenuChoicePalette';
import { VIRTUALIZED_LIST_PROPS } from '@/constants/listVirtualization';
import type { SavedLineup } from '@/data/lineups';
import type { Formation } from '@/data/squad';
import type { GameDayMatch } from '@/data/gameday';
import type { useColors } from '@/hooks/useColors';
import { styles } from './gamedayStyles';

export function StartingLineupPickerModal({
  visible,
  onClose,
  colors,
  lineupIssue,
  savedLineups,
  assignments,
  savedStartingPlan,
  hasSavedMatchAssignments,
  activeMatch,
  matchStarterAssignments,
  formation,
  onChooseLineup,
}: {
  visible: boolean;
  onClose: () => void;
  colors: ReturnType<typeof useColors>;
  lineupIssue: string | null;
  savedLineups: SavedLineup[];
  assignments: Record<string, string | null>;
  savedStartingPlan: NonNullable<GameDayMatch['lineupPlans']>[number] | undefined;
  hasSavedMatchAssignments: boolean;
  activeMatch: GameDayMatch | null;
  matchStarterAssignments: Record<string, string>;
  formation: Formation;
  onChooseLineup: (lineupId: string) => void;
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <Pressable
          accessibilityLabel="Close starting lineup picker"
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <View
          style={[
            styles.matchSheet,
            styles.startingLineupPickerSheet,
            { backgroundColor: colors.background, borderColor: colors.border },
          ]}
          testID="gameday-starting-lineup-picker"
        >
          <View style={styles.sheetHeader}>
            <Text style={[styles.cardTitle, { color: colors.foreground }]}>Choose starting lineup</Text>
            <Pressable
              accessibilityLabel="Close starting lineup picker"
              onPress={onClose}
              hitSlop={8}
            >
              <Feather name="x" size={20} color={colors.mutedForeground} />
            </Pressable>
          </View>
          {lineupIssue ? (
            <Text accessibilityRole="alert" style={[styles.body, { color: colors.destructive }]}>
              {lineupIssue}
            </Text>
          ) : null}
          <FlatList
            {...VIRTUALIZED_LIST_PROPS}
            style={styles.matchOptions}
            contentContainerStyle={styles.startingLineupOptionsContent}
            data={savedLineups}
            keyExtractor={(lineup) => lineup.id}
            testID="gameday-starting-lineup-options"
            ListHeaderComponent={(() => {
              const currentAssigned = Object.values(assignments).filter(Boolean).length;
              const currentSelected = savedStartingPlan?.name === 'Current pitch' ||
                (!savedStartingPlan && hasSavedMatchAssignments && activeMatch?.lineupFormationId === formation.id &&
                  Object.entries(assignments).filter(([, id]) => !!id)
                    .every(([slotId, id]) => matchStarterAssignments[slotId] === id));
              const palette = selectableCardPalette(colors, currentSelected);
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: currentSelected }}
                  testID="gameday-starting-lineup-option-current"
                  onPress={() => onChooseLineup('@draft')}
                  style={[
                    styles.startingLineupOption,
                    { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                  ]}
                >
                  <View style={styles.flex}>
                    <Text style={[styles.startingLineupOptionName, { color: palette.textColor }]}>Current lineup</Text>
                    <Text style={[styles.matchMenuSummaryText, { color: colors.mutedForeground }]}>
                      {currentAssigned} players · {formation.name}
                    </Text>
                  </View>
                  {currentSelected ? <Feather name="check-circle" size={18} color={colors.primary} /> : null}
                </Pressable>
              );
            })()}
            ListFooterComponent={!savedLineups.length ? (
              <Text style={[styles.emptyRoster, { color: colors.mutedForeground }]}>
                No saved lineups yet. Use Edit / Create to build one.
              </Text>
            ) : null}
            renderItem={({ item: lineup }) => {
              const assigned = Object.entries(lineup.assignments).filter(([, id]) => !!id);
              const selected = savedStartingPlan?.name === lineup.name &&
                savedStartingPlan.formationId === lineup.formationId;
              const palette = selectableCardPalette(colors, selected);
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  testID={`gameday-starting-lineup-option-${lineup.id}`}
                  onPress={() => onChooseLineup(lineup.id)}
                  style={[
                    styles.startingLineupOption,
                    { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                  ]}
                >
                  <View style={styles.flex}>
                    <Text numberOfLines={1} style={[styles.startingLineupOptionName, { color: palette.textColor }]}>
                      {lineup.name}
                    </Text>
                    <Text style={[styles.matchMenuSummaryText, { color: colors.mutedForeground }]}>
                      {assigned.length} players · {lineup.formationId}
                    </Text>
                  </View>
                  {selected ? <Feather name="check-circle" size={18} color={colors.primary} /> : null}
                </Pressable>
              );
            }}
          />
        </View>
      </View>
    </Modal>
  );
}
