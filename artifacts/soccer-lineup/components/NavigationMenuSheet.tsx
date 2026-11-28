import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { AppText as Text } from '@/components/AppControls';
import { selectableCardPalette } from '@/components/submenuChoicePalette';
import { MODAL_SCRIM_COLOR } from '@/constants/colors';
import { APP_ICON_REGISTRY } from '@/constants/iconRegistry';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { useColors } from '@/hooks/useColors';

type NavigationRoute =
  | '/'
  | '/gameday'
  | '/team'
  | '/team/roster'
  | '/team/stats'
  | '/practices'
  | '/calendar'
  | '/settings';

type DestinationIcon =
  | 'matches'
  | 'lineup'
  | 'teams'
  | 'roster'
  | 'stats'
  | 'practices'
  | 'calendar'
  | 'settings';

type NavigationMenuSheetProps = {
  visible: boolean;
  onClose: () => void;
};

type Destination = {
  id: string;
  label: string;
  route: NavigationRoute;
  icon: DestinationIcon;
};

const DESTINATION_GROUPS: { id: string; label: string; destinations: Destination[] }[] = [
  {
    id: 'match-practice',
    label: 'Matches & Practices',
    destinations: [
      { id: 'matches', label: 'Matches', route: '/gameday', icon: 'matches' },
      { id: 'practices', label: 'Practices', route: '/practices', icon: 'practices' },
    ],
  },
  {
    id: 'team-tools',
    label: 'Team',
    destinations: [
      { id: 'lineup', label: 'Lineup', route: '/', icon: 'lineup' },
      { id: 'roster', label: 'Roster', route: '/team/roster', icon: 'roster' },
      { id: 'teams', label: 'Teams', route: '/team', icon: 'teams' },
      { id: 'stats', label: 'Stats', route: '/team/stats', icon: 'stats' },
    ],
  },
  {
    id: 'planning',
    label: 'Planning',
    destinations: [
      { id: 'calendar', label: 'Calendar', route: '/calendar', icon: 'calendar' },
      { id: 'settings', label: 'Settings', route: '/settings', icon: 'settings' },
    ],
  },
];

function DestinationGlyph({
  icon,
  color,
  size,
}: {
  icon: DestinationIcon;
  color: string;
  size: number;
}) {
  if (icon === 'practices') {
    return <MaterialCommunityIcons name={APP_ICON_REGISTRY.navigation.practices} size={size} color={color} />;
  }
  return <Feather name={APP_ICON_REGISTRY.navigation[icon]} size={size} color={color} />;
}

function isRouteSelected(pathname: string, route: NavigationRoute): boolean {
  if (route === '/team') return pathname === '/team' || pathname === '/teams';
  return pathname === route;
}

export function NavigationMenuSheet({ visible, onClose }: NavigationMenuSheetProps) {
  const colors = useColors();
  const pathname = usePathname();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const useTwoColumns = windowWidth >= 640 && windowWidth > windowHeight;

  const navigate = (route: NavigationRoute) => {
    onClose();
    if (isRouteSelected(pathname, route)) return;
    if (route === '/settings') {
      router.replace({ pathname: '/settings', params: { returnTo: pathname } });
      return;
    }
    router.replace(route);
  };

  return (
    <Modal
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
      transparent
      visible={visible}
    >
      <View style={[styles.overlay, { backgroundColor: MODAL_SCRIM_COLOR }]} testID="navigation-menu-overlay">
        <Pressable
          accessibilityLabel="Close page navigation"
          accessibilityRole="button"
          onPress={onClose}
          style={StyleSheet.absoluteFill}
          testID="navigation-menu-backdrop"
        />
        <View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              backgroundColor: colors.background,
              borderColor: colors.border,
              maxWidth: useTwoColumns ? 760 : 520,
            },
          ]}
          testID="navigation-menu-sheet"
        >
          <View style={styles.sheetHeader}>
            <View style={styles.sheetIntro}>
              <Text style={[styles.heading, { color: colors.foreground }]}>Choose a page</Text>
              <Text style={[styles.subheading, { color: colors.mutedForeground }]}>
                Go to a section of Pitch Control
              </Text>
            </View>
            <Pressable
              accessibilityLabel="Close page navigation"
              accessibilityRole="button"
              onPress={onClose}
              hitSlop={8}
              testID="navigation-menu-close"
            >
              <Feather name="x" size={20} color={colors.mutedForeground} />
            </Pressable>
          </View>
          <ScrollView
            contentContainerStyle={[
              styles.destinationList,
            ]}
            showsVerticalScrollIndicator={false}
            testID="navigation-menu-destinations"
          >
            {DESTINATION_GROUPS.map((group) => (
              <View key={group.id} style={styles.destinationGroup} testID={`navigation-group-${group.id}`}>
                <Text style={[styles.groupHeading, { color: colors.mutedForeground }]}>
                  {group.label}
                </Text>
                <View style={[styles.destinationItems, useTwoColumns && styles.destinationItemsWide]}>
                  {group.destinations.map(({ id, label, route, icon }) => {
                    const selected = isRouteSelected(pathname, route);
                    const palette = selectableCardPalette(colors, selected);
                    return (
                      <Pressable
                        key={id}
                        accessibilityRole="button"
                        accessibilityLabel={label}
                        accessibilityState={{ selected }}
                        onPress={() => navigate(route)}
                        style={[
                          styles.destination,
                          useTwoColumns && styles.destinationWide,
                          { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                        ]}
                        testID={`navigation-destination-${id}`}
                      >
                        <DestinationGlyph
                          icon={icon}
                          color={selected ? colors.primary : colors.mutedForeground}
                          size={useTwoColumns ? 22 : 20}
                        />
                        <Text numberOfLines={1} style={[styles.destinationLabel, { color: palette.textColor }]}>
                          {label}
                        </Text>
                        {selected ? <Feather name="check-circle" size={20} color={colors.primary} /> : null}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
          </ScrollView>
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
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  sheet: {
    width: '100%',
    maxHeight: '90%',
    borderWidth: 1,
    borderRadius: 24,
    paddingTop: 14,
    paddingHorizontal: 18,
    paddingBottom: 14,
  },
  sheetHeader: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sheetIntro: { flex: 1, gap: 3 },
  heading: { fontSize: 22, fontWeight: TEXT_WEIGHT.heavy },
  subheading: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.medium },
  destinationList: { width: '100%', gap: 12, paddingTop: 6, paddingBottom: 4 },
  destinationGroup: { width: '100%', gap: 6 },
  groupHeading: { fontSize: 14, fontWeight: TEXT_WEIGHT.semibold },
  destinationItems: { width: '100%', gap: 8 },
  destinationItemsWide: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  destination: {
    width: '100%',
    minHeight: 60,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  destinationWide: {
    width: '48%',
    minHeight: 64,
  },
  destinationLabel: { flex: 1, fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
});
