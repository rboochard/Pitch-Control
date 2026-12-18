import React from 'react';
import { FlatList, Modal, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { PlayerLinkModal } from '@/components/PlayerLinkModal';
import { VIRTUALIZED_LIST_PROPS } from '@/constants/listVirtualization';
import { titleCaseHeader } from '@/constants/typography';
import type { MatchGoalkeepingEvent, getSeasonPlayerIdentityOptions } from '@/data/playerStats';
import { useColors } from '@/hooks/useColors';
import { styles } from './statsStyles';

export function StatsModals({
  goalkeeperEditor,
  setGoalkeeperEditor,
  currentGoalkeeperEvent,
  goalkeeperCandidates,
  chooseGoalkeeperForEvent,
  linkModalVisible,
  setLinkModalVisible,
  identityOptions,
  linkPlayerIdentities,
  setSelectedIdentityId,
  help,
  setHelp,
}: {
  goalkeeperEditor: Pick<MatchGoalkeepingEvent, 'source' | 'id'> | null;
  setGoalkeeperEditor: React.Dispatch<React.SetStateAction<Pick<MatchGoalkeepingEvent, 'source' | 'id'> | null>>;
  currentGoalkeeperEvent: MatchGoalkeepingEvent | null;
  goalkeeperCandidates: { id: string; name: string }[];
  chooseGoalkeeperForEvent: (goalkeeperPlayerId: string | null) => void;
  linkModalVisible: boolean;
  setLinkModalVisible: React.Dispatch<React.SetStateAction<boolean>>;
  identityOptions: ReturnType<typeof getSeasonPlayerIdentityOptions>;
  linkPlayerIdentities: (keepIdentityId: string, mergeIdentityId: string) => void;
  setSelectedIdentityId: React.Dispatch<React.SetStateAction<string | null>>;
  help: { title: string; text: string } | null;
  setHelp: React.Dispatch<React.SetStateAction<{ title: string; text: string } | null>>;
}) {
  const colors = useColors();
  return (
    <>
      <Modal
        visible={goalkeeperEditor !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setGoalkeeperEditor(null)}
      >
        <View style={styles.helpOverlay} testID="match-goalkeeper-editor">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss goalkeeper choices"
            onPress={() => setGoalkeeperEditor(null)}
            style={StyleSheet.absoluteFill}
            testID="match-goalkeeper-editor-backdrop"
          />
          <View accessibilityViewIsModal style={[styles.goalkeeperEditorCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.helpHeader}>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Choose goalkeeper</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close goalkeeper choices"
                onPress={() => setGoalkeeperEditor(null)}
                hitSlop={8}
                style={styles.helpClose}
                testID="match-goalkeeper-editor-close"
              >
                <Feather name="x" size={20} color={colors.foreground} />
              </Pressable>
            </View>
            <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>
              {currentGoalkeeperEvent?.type === 'goal'
                ? 'Choose who faced this goal. The paired shot stays one attempt.'
                : currentGoalkeeperEvent?.type === 'save'
                  ? 'Choose who made this save.'
                  : 'Choose who faced this shot.'}
            </Text>
            <FlatList
              {...VIRTUALIZED_LIST_PROPS}
              style={styles.goalkeeperChoices}
              keyboardShouldPersistTaps="handled"
              data={goalkeeperCandidates}
              keyExtractor={(candidate) => candidate.id}
              ListHeaderComponent={(
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: currentGoalkeeperEvent?.goalkeeperPlayerId === null }}
                  onPress={() => chooseGoalkeeperForEvent(null)}
                  style={[styles.goalkeeperChoice, { borderColor: colors.border, backgroundColor: colors.secondary }]}
                  testID="match-goalkeeper-choice-unassigned"
                >
                  <Text style={[styles.goalkeeperChoiceText, { color: colors.foreground }]}>Leave unassigned</Text>
                  {currentGoalkeeperEvent?.goalkeeperPlayerId === null
                    ? <Feather name="check" size={18} color={colors.primary} />
                    : null}
                </Pressable>
              )}
              renderItem={({ item: candidate }) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: currentGoalkeeperEvent?.goalkeeperPlayerId === candidate.id }}
                  onPress={() => chooseGoalkeeperForEvent(candidate.id)}
                  style={[styles.goalkeeperChoice, { borderColor: colors.border, backgroundColor: colors.card }]}
                  testID={`match-goalkeeper-choice-${candidate.id}`}
                >
                  <Text style={[styles.goalkeeperChoiceText, { color: colors.foreground }]}>{candidate.name}</Text>
                  {currentGoalkeeperEvent?.goalkeeperPlayerId === candidate.id
                    ? <Feather name="check" size={18} color={colors.primary} />
                    : null}
                </Pressable>
              )}
            />
          </View>
        </View>
      </Modal>
      <PlayerLinkModal
        visible={linkModalVisible}
        candidates={identityOptions}
        onClose={() => setLinkModalVisible(false)}
        onLink={(keepIdentityId, mergeIdentityId) => {
          linkPlayerIdentities(keepIdentityId, mergeIdentityId);
          setSelectedIdentityId(keepIdentityId);
        }}
      />
      <Modal visible={help !== null} transparent animationType="fade" onRequestClose={() => setHelp(null)}>
        <View style={styles.helpOverlay}>
          <Pressable accessibilityRole="button" accessibilityLabel="Dismiss help"
            onPress={() => setHelp(null)} style={StyleSheet.absoluteFill} testID="stats-help-backdrop" />
          <View accessibilityViewIsModal
            style={[styles.helpCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.helpHeader}>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{help ? titleCaseHeader(help.title) : ''}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Close help"
                onPress={() => setHelp(null)} hitSlop={8} style={styles.helpClose}
                testID="stats-help-close">
                <Feather name="x" size={20} color={colors.foreground} />
              </Pressable>
            </View>
            <Text style={[styles.helpText, { color: colors.foreground }]}>{help?.text}</Text>
          </View>
        </View>
      </Modal>
    </>
  );
}
