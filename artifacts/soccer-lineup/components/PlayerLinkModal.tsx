import { useEffect, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { TEXT_ROLE_FONT_FAMILY, TEXT_ROLE_SIZE, TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { MODAL_SCRIM_COLOR } from '@/constants/colors';
import type { PlayerIdentityOption } from '@/data/playerStats';
import { useColors } from '@/hooks/useColors';
import { selectableCardPalette } from '@/components/submenuChoicePalette';

interface PlayerLinkModalProps {
  visible: boolean;
  candidates: PlayerIdentityOption[];
  onClose: () => void;
  onLink: (keepIdentityId: string, mergeIdentityId: string) => void;
}

export function PlayerLinkModal({ visible, candidates, onClose, onLink }: PlayerLinkModalProps) {
  const colors = useColors();
  const [keepIdentityId, setKeepIdentityId] = useState<string | null>(null);
  const [mergeIdentityId, setMergeIdentityId] = useState<string | null>(null);
  const [issue, setIssue] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setKeepIdentityId(null);
      setMergeIdentityId(null);
      setIssue(null);
    }
  }, [visible]);

  const optionList = (selectedId: string | null, onSelect: (id: string) => void, excludedId: string | null) => (
    <View style={styles.options}>
      {candidates.filter((candidate) => candidate.identityId !== excludedId).map((candidate) => {
        const selected = candidate.identityId === selectedId;
        const palette = selectableCardPalette(colors, selected);
        return (
          <Pressable
            key={candidate.identityId}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => {
              onSelect(candidate.identityId);
              setIssue(null);
            }}
            style={[
              styles.option,
              {
                backgroundColor: palette.backgroundColor,
                borderColor: palette.borderColor,
              },
            ]}
          >
            <Text style={[styles.optionName, { color: palette.textColor }]}>
              {candidate.name}
            </Text>
            <Text style={[styles.optionTeam, { color: colors.mutedForeground }]}>
              {candidate.rosterLabels.join(' · ')}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );

  const submit = () => {
    if (!keepIdentityId || !mergeIdentityId) {
      setIssue('Choose both player records.');
      return;
    }
    if (keepIdentityId === mergeIdentityId) {
      setIssue('Choose two different player records.');
      return;
    }
    onLink(keepIdentityId, mergeIdentityId);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.overlay}>
        <View style={[styles.sheet, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <View style={styles.header}>
            <View style={styles.headerCopy}>
              <Text style={[styles.eyebrow, { color: colors.primary }]}>PLAYER IDENTITY</Text>
              <Text style={[styles.title, { color: colors.foreground }]}>{titleCaseHeader('Link player records')}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close player linking"
              onPress={onClose}
              style={styles.close}
            >
              <Feather name="x" size={22} color={colors.foreground} />
            </Pressable>
          </View>
          <Text style={[styles.description, { color: colors.mutedForeground }]}>
            Link two roster entries for the same person. Their season stats will combine; their roster details stay separate.
          </Text>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{titleCaseHeader('Keep this player identity')}</Text>
            {optionList(keepIdentityId, setKeepIdentityId, mergeIdentityId)}
            <Text style={[styles.sectionTitle, { color: colors.foreground, marginTop: 18 }]}>{titleCaseHeader('Also link this entry')}</Text>
            {optionList(mergeIdentityId, setMergeIdentityId, keepIdentityId)}
          </ScrollView>
          {issue ? <Text accessibilityRole="alert" style={[styles.issue, { color: colors.destructive }]}>{issue}</Text> : null}
          <Pressable
            accessibilityRole="button"
            onPress={submit}
            style={[styles.submit, { backgroundColor: colors.primary }]}
            testID="link-player-identities"
          >
            <Text style={[styles.submitText, { color: colors.primaryForeground }]}>Link player records</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 14,
    backgroundColor: MODAL_SCRIM_COLOR,
  },
  sheet: { width: '100%', maxWidth: 520, maxHeight: '90%', borderRadius: 24, borderWidth: 1, paddingTop: 18, paddingHorizontal: 20, paddingBottom: 24 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  headerCopy: { gap: 3 },
  eyebrow: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 1.3 },
  title: { fontSize: TEXT_SIZE.dialog, fontWeight: TEXT_WEIGHT.bold },
  close: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  description: { fontSize: TEXT_SIZE.small, lineHeight: 19, marginTop: 8 },
  content: { paddingTop: 20, paddingBottom: 12 },
  sectionTitle: { fontFamily: TEXT_ROLE_FONT_FAMILY.heading, fontSize: TEXT_ROLE_SIZE.sectionHeading, fontWeight: TEXT_WEIGHT.bold, marginBottom: 9 },
  options: { gap: 7 },
  option: { minHeight: 52, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, justifyContent: 'center' },
  optionName: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.semibold },
  optionTeam: { fontSize: TEXT_SIZE.caption, marginTop: 2 },
  issue: { fontSize: TEXT_SIZE.small, marginVertical: 8, fontWeight: TEXT_WEIGHT.semibold },
  submit: { minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 14, padding: 12, marginTop: 12 },
  submitText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
});
