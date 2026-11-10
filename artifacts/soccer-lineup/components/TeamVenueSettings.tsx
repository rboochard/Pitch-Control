import { Feather } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { googleMapsSearchUrl, googleMapsUrlForVenue, type TeamRecord } from '@/data/organizations';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import { useColors } from '@/hooks/useColors';
import { submenuTogglePalette } from '@/components/submenuChoicePalette';
import { insetSurfacePalette } from '@/components/surfacePalette';
import { useSquad } from '@/store/SquadContext';

export function TeamVenueSettings({ team }: { team: TeamRecord }) {
  const colors = useColors();
  const compactCardStyle = useCompactCardStyle();
  const { setTeamHomeVenue } = useSquad();
  const [expanded, setExpanded] = useState(false);
  const [address, setAddress] = useState(team.homeVenueAddress);
  const [mapsUrl, setMapsUrl] = useState(team.homeVenueMapsUrl);
  const [notice, setNotice] = useState('');

  const save = () => {
    const error = setTeamHomeVenue(team.id, address, mapsUrl);
    setNotice(error || 'Home venue saved.');
  };
  const openMaps = async () => {
    const url = googleMapsUrlForVenue(address, mapsUrl);
    if (!url) return;
    try {
      await Linking.openURL(url);
    } catch {
      setNotice('Could not open Maps on this device.');
    }
  };
  const findAddressInMaps = async () => {
    const url = googleMapsSearchUrl(address || `${team.name} home soccer field`);
    if (!url) return;
    try {
      await Linking.openURL(url);
      setNotice('Copy the chosen address or share link from Maps back into this form.');
    } catch {
      setNotice('Could not open Maps on this device.');
    }
  };

  return (
    <View style={[compactCardStyle(styles.card), insetSurfacePalette(colors)]} testID="team-home-venue">
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded((current) => !current)}
        style={[
          styles.header,
          {
            backgroundColor: submenuTogglePalette(colors, expanded).backgroundColor,
            borderColor: submenuTogglePalette(colors, expanded).borderColor,
            borderWidth: 1,
            borderRadius: 10,
          },
        ]}
        testID="team-home-venue-toggle"
      >
        <Feather name="map-pin" size={17} color={submenuTogglePalette(colors, expanded).iconColor} />
        <View style={styles.copy}>
          <Text style={[styles.title, { color: colors.foreground }]}>{titleCaseHeader('Home Venue')}</Text>
          <Text style={[styles.summary, { color: colors.mutedForeground }]} numberOfLines={1}>
            {team.homeVenueAddress || 'Set an address or Maps link'}
          </Text>
        </View>
        <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={submenuTogglePalette(colors, expanded).chevronColor} />
      </Pressable>
      {expanded ? (
        <View style={styles.details}>
          <Text style={[styles.label, { color: colors.foreground }]}>Address / Field</Text>
          <TextInput
            value={address}
            onChangeText={setAddress}
            placeholder="Home field or street address"
            placeholderTextColor={colors.mutedForeground}
            maxLength={160}
            style={[styles.input, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
            testID="team-home-venue-address"
          />
          <Pressable
            accessibilityRole="button"
            onPress={findAddressInMaps}
            style={[styles.secondaryButton, styles.findButton, { backgroundColor: colors.card, borderColor: colors.border }]}
            testID="team-home-venue-find-map"
          >
            <Feather name="search" size={15} color={colors.primary} />
            <Text style={[styles.buttonText, { color: colors.foreground }]}>Find Address in Maps</Text>
          </Pressable>
          <Text style={[styles.label, { color: colors.foreground }]}>Google Maps Link</Text>
          <TextInput
            value={mapsUrl}
            onChangeText={setMapsUrl}
            placeholder="Paste a Maps share link (optional)"
            placeholderTextColor={colors.mutedForeground}
            maxLength={500}
            autoCapitalize="none"
            keyboardType="url"
            style={[styles.input, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
            testID="team-home-venue-map-link"
          />
          <View style={styles.actions}>
            {address || mapsUrl ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open home venue in Maps"
                onPress={openMaps}
                style={[styles.secondaryButton, { backgroundColor: colors.card, borderColor: colors.border }]}
                testID="team-home-venue-open-map"
              >
                <Feather name="map" size={16} color={colors.primary} />
                <Text style={[styles.buttonText, { color: colors.foreground }]}>Open Map</Text>
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              onPress={save}
              style={[styles.saveButton, { backgroundColor: colors.primary, borderColor: colors.primary }]}
              testID="team-home-venue-save"
            >
              <Feather name="check" size={16} color={colors.primaryForeground} />
              <Text style={[styles.buttonText, { color: colors.primaryForeground }]}>Save Venue</Text>
            </Pressable>
          </View>
          {notice ? <Text style={[styles.notice, { color: notice.startsWith('Could not') ? colors.destructive : colors.mutedForeground }]}>{notice}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 11, gap: 9 },
  header: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 12, paddingVertical: 4 },
  copy: { flex: 1, minWidth: 0 },
  title: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  summary: { fontSize: TEXT_SIZE.small, marginTop: 2 },
  details: { gap: 7 },
  label: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold, marginTop: 3 },
  input: { minHeight: 44, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, fontSize: TEXT_SIZE.body },
  actions: { flexDirection: 'row', gap: 8, marginTop: 3 },
  secondaryButton: { flex: 1, minHeight: 42, borderWidth: 1, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  findButton: { flex: 0, alignSelf: 'flex-start', paddingHorizontal: 10, minHeight: 36, marginTop: 1 },
  saveButton: { flex: 1, minHeight: 42, borderWidth: 1, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  buttonText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  notice: { fontSize: TEXT_SIZE.small },
});
