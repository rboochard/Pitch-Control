import { Feather } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Linking, Modal, StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { MODAL_SCRIM_COLOR } from '@/constants/colors';
import { googleMapsSearchUrl, googleMapsUrlForVenue, type OpponentRecord } from '@/data/organizations';
import { useColors } from '@/hooks/useColors';
import { useSquad } from '@/store/SquadContext';
import { selectableCardPalette } from '@/components/submenuChoicePalette';

interface OpponentDraft {
  id?: string;
  name: string;
  abbreviation: string;
  venueAddress: string;
  mapsUrl: string;
}

export function OpponentManagerModal({
  visible,
  selectedOpponentId,
  onClose,
  onSelect,
  onSaved,
}: {
  visible: boolean;
  selectedOpponentId: string | null;
  onClose: () => void;
  onSelect: (opponent: OpponentRecord) => void;
  onSaved: (opponent: OpponentRecord) => void;
}) {
  const colors = useColors();
  const { opponents, saveOpponent } = useSquad();
  const [draft, setDraft] = useState<OpponentDraft | null>(null);
  const [error, setError] = useState('');
  const [mapsNotice, setMapsNotice] = useState('');

  const close = () => {
    setDraft(null);
    setError('');
    setMapsNotice('');
    onClose();
  };
  const addOpponent = () => {
    setError('');
    setMapsNotice('');
    setDraft({ name: '', abbreviation: '', venueAddress: '', mapsUrl: '' });
  };
  const editOpponent = (opponent: OpponentRecord) => {
    setError('');
    setMapsNotice('');
    setDraft({ ...opponent });
  };
  const save = () => {
    if (!draft) return;
    const result = saveOpponent(draft);
    if (!result.opponent) {
      setError(result.error || 'Could not save this opponent.');
      return;
    }
    onSaved(result.opponent);
    if (!draft.id) onSelect(result.opponent);
    setDraft(null);
    setError('');
  };
  const openMaps = async (address: string, mapsUrl: string) => {
    const url = googleMapsUrlForVenue(address, mapsUrl);
    if (!url) return;
    try {
      await Linking.openURL(url);
    } catch {
      setError('Could not open that map link on this device.');
    }
  };
  const findAddressInMaps = async () => {
    if (!draft) return;
    const url = googleMapsSearchUrl(draft.venueAddress || draft.name);
    if (!url) {
      setError('Enter an opponent or venue name to search Maps.');
      return;
    }
    try {
      await Linking.openURL(url);
      setError('');
      setMapsNotice('Copy the chosen address or Maps share link back into this form.');
    } catch {
      setError('Could not open Maps on this device.');
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <View style={styles.overlay}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close opponents"
          onPress={close}
          style={StyleSheet.absoluteFill}
          testID="opponents-modal-backdrop"
        />
        <View
          accessibilityViewIsModal
          style={[
            styles.card,
            { backgroundColor: colors.background, borderColor: colors.border },
          ]}
        >
          <View style={styles.header}>
            <View style={styles.titleCopy}>
              <Text style={[styles.title, { color: colors.foreground }]}>
                {draft ? titleCaseHeader(draft.id ? 'Edit opponent' : 'Add opponent') : 'Opponents'}
              </Text>
              {!draft ? (
                <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
                  Saved separately from your team rosters
                </Text>
              ) : null}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close opponents"
              onPress={close}
              style={styles.iconButton}
              testID="opponents-modal-close"
            >
              <Feather name="x" size={20} color={colors.foreground} />
            </Pressable>
          </View>

          {draft ? (
            <KeyboardAwareScrollViewCompat
              style={styles.formScroll}
              contentContainerStyle={styles.formContent}
              keyboardShouldPersistTaps="handled"
              bottomOffset={18}
            >
              <Text style={[styles.label, { color: colors.foreground }]}>Opponent Name</Text>
              <TextInput
                value={draft.name}
                onChangeText={(name) => setDraft((current) => current ? { ...current, name } : current)}
                placeholder="Team or club"
                placeholderTextColor={colors.mutedForeground}
                maxLength={60}
                style={[styles.input, { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.border }]}
                testID="opponent-name-input"
              />

              <Text style={[styles.label, { color: colors.foreground }]}>Abbreviation</Text>
              <TextInput
                value={draft.abbreviation}
                onChangeText={(abbreviation) => setDraft((current) => current ? { ...current, abbreviation: abbreviation.toUpperCase().slice(0, 4) } : current)}
                placeholder="Auto from name"
                placeholderTextColor={colors.mutedForeground}
                maxLength={4}
                autoCapitalize="characters"
                style={[styles.input, styles.abbreviationInput, { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.border }]}
                testID="opponent-abbreviation-input"
              />

              <Text style={[styles.label, { color: colors.foreground }]}>Away Venue</Text>
              <TextInput
                value={draft.venueAddress}
                onChangeText={(venueAddress) => setDraft((current) => current ? { ...current, venueAddress } : current)}
                placeholder="Field name or street address"
                placeholderTextColor={colors.mutedForeground}
                maxLength={160}
                style={[styles.input, { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.border }]}
                testID="opponent-venue-input"
              />
              <Pressable
                accessibilityRole="button"
                onPress={findAddressInMaps}
                style={[styles.findButton, { backgroundColor: colors.background, borderColor: colors.border }]}
                testID="opponent-venue-find-map"
              >
                <Feather name="search" size={15} color={colors.primary} />
                <Text style={[styles.findButtonText, { color: colors.foreground }]}>Find Address in Maps</Text>
              </Pressable>
              {mapsNotice ? <Text style={[styles.mapsNotice, { color: colors.mutedForeground }]}>{mapsNotice}</Text> : null}

              <Text style={[styles.label, { color: colors.foreground }]}>Google Maps Link</Text>
              <TextInput
                value={draft.mapsUrl}
                onChangeText={(mapsUrl) => setDraft((current) => current ? { ...current, mapsUrl } : current)}
                placeholder="Paste a Maps share link (optional)"
                placeholderTextColor={colors.mutedForeground}
                maxLength={500}
                autoCapitalize="none"
                keyboardType="url"
                style={[styles.input, { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.border }]}
                testID="opponent-maps-input"
              />
              {error ? <Text style={[styles.error, { color: colors.destructive }]}>{error}</Text> : null}
              <View style={styles.actions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => { setDraft(null); setError(''); }}
                  style={[styles.actionButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                  testID="opponent-edit-cancel"
                >
                  <Text style={[styles.actionText, { color: colors.foreground }]}>Back</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={save}
                  style={[styles.actionButton, styles.saveButton, { backgroundColor: colors.primary, borderColor: colors.primary }]}
                  testID="opponent-save"
                >
                  <Feather name="check" size={16} color={colors.primaryForeground} />
                  <Text style={[styles.actionText, { color: colors.primaryForeground }]}>Save</Text>
                </Pressable>
              </View>
            </KeyboardAwareScrollViewCompat>
          ) : (
            <View style={styles.listArea}>
              <Pressable
                accessibilityRole="button"
                onPress={addOpponent}
                style={[styles.addButton, { backgroundColor: colors.primary, borderColor: colors.primary }]}
                testID="opponent-add"
              >
                <Feather name="plus" size={17} color={colors.primaryForeground} />
                <Text style={[styles.actionText, { color: colors.primaryForeground }]}>Add Opponent</Text>
              </Pressable>
              <View style={styles.list}>
                {opponents.length ? opponents.map((opponent) => {
                  const selected = opponent.id === selectedOpponentId;
                  const palette = selectableCardPalette(colors, selected);
                  return (
                    <View
                      key={opponent.id}
                      style={[
                        styles.opponentRow,
                        {
                          backgroundColor: palette.backgroundColor,
                          borderColor: palette.borderColor,
                        },
                      ]}
                    >
                      <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        accessibilityLabel={`Select ${opponent.name}`}
                        onPress={() => { onSelect(opponent); close(); }}
                        style={styles.selectOpponent}
                        testID={`select-opponent-${opponent.id}`}
                      >
                        <View style={styles.rowCopy}>
                          <Text style={[styles.opponentName, { color: colors.foreground }]}>
                            {opponent.name}
                          </Text>
                          <Text style={[styles.rowSubtitle, { color: colors.mutedForeground }]}>
                            {opponent.venueAddress || 'Away venue not set'}
                          </Text>
                        </View>
                        {selected ? <Feather name="check-circle" size={18} color={colors.primary} /> : null}
                      </Pressable>
                      {opponent.venueAddress || opponent.mapsUrl ? (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Open ${opponent.name} in Maps`}
                          onPress={() => openMaps(opponent.venueAddress, opponent.mapsUrl)}
                          style={styles.iconButton}
                          testID={`opponent-map-${opponent.id}`}
                        >
                          <Feather name="map-pin" size={16} color={colors.primary} />
                        </Pressable>
                      ) : null}
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Edit ${opponent.name}`}
                        onPress={() => editOpponent(opponent)}
                        style={styles.iconButton}
                        testID={`edit-opponent-${opponent.id}`}
                      >
                        <Feather name="edit-2" size={16} color={colors.mutedForeground} />
                      </Pressable>
                    </View>
                  );
                }) : (
                  <Text style={[styles.empty, { color: colors.mutedForeground }]}>
                    No saved opponents yet.
                  </Text>
                )}
              </View>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 18, backgroundColor: MODAL_SCRIM_COLOR },
  card: { width: '100%', maxWidth: 460, maxHeight: '90%', borderWidth: 1, borderRadius: 18, padding: 16, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  titleCopy: { flex: 1, gap: 3 },
  title: { fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.bold },
  subtitle: { fontSize: TEXT_SIZE.small },
  iconButton: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  listArea: { gap: 10, flexShrink: 1 },
  addButton: { minHeight: 42, borderWidth: 1, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  list: { gap: 8, flexShrink: 1 },
  opponentRow: { minHeight: 58, borderWidth: 1, borderRadius: 12, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 7, gap: 3 },
  selectOpponent: { flex: 1, minWidth: 0, minHeight: 56, flexDirection: 'row', alignItems: 'center', paddingLeft: 7, gap: 8 },
  rowCopy: { flex: 1, minWidth: 0, gap: 2 },
  opponentName: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  rowSubtitle: { fontSize: TEXT_SIZE.small },
  empty: { paddingVertical: 18, textAlign: 'center', fontSize: TEXT_SIZE.body },
  formScroll: { flexShrink: 1 },
  formContent: { gap: 8, paddingBottom: 8 },
  label: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold, marginTop: 3 },
  input: { minHeight: 44, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, fontSize: TEXT_SIZE.body },
  abbreviationInput: { maxWidth: 150, textAlign: 'center', letterSpacing: 1 },
  findButton: { alignSelf: 'flex-start', minHeight: 36, borderWidth: 1, borderRadius: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 10, marginTop: -2 },
  findButtonText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  mapsNotice: { fontSize: TEXT_SIZE.caption, marginTop: -4 },
  error: { fontSize: TEXT_SIZE.small, lineHeight: 18 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 5 },
  actionButton: { flex: 1, minHeight: 44, borderWidth: 1, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  saveButton: { flex: 1.5 },
  actionText: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
});
