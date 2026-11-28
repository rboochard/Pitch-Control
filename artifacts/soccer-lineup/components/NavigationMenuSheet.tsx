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

const DESTINATIONS: {
  id: string;
  label: string;
  route: NavigationRoute;
  icon: DestinationIcon;
}[] = [
  { id: 'matches', label: 'Matches', route: '/gameday', icon: 'matches' },
  { id: 'practices', label: 'Practices', route: '/practices', icon: 'practices' },
  { id: 'lineup', label: 'Lineup', route: '/', icon: 'lineup' },
  { id: 'roster', label: 'Roster', route: '/team/roster', icon: 'roster' },
  { id: 'teams', label: 'Teams', route: '/team', icon: 'teams' },
  { id: 'stats', label: 'Stats', route: '/team/stats', icon: 'stats' },
  { id: 'calendar', label: 'Calendar', route: '/calendar', icon: 'calendar' },
  { id: 'settings', label: 'Settings', route: '/settings', icon: 'settings' },
];

const DESTINATION_BUTTON_WIDTH = Math.max(
  220,
  Math.ceil(Math.max(...DESTINATIONS.map(({ label }) => label.length)) * TEXT_SIZE.button * 0.72 + 100),
);
const WIDE_NAVIGATION_SHEET_WIDTH = 520;

function DestinationGlyph({
  icon,
  color,
}: {
  icon: DestinationIcon;
  color: string;
}) {
  if (icon === 'practices') {
    return <MaterialCommunityIcons name={APP_ICON_REGISTRY.navigation.practices} size={19} color={color} />;
  }
  return <Feather name={APP_ICON_REGISTRY.navigation[icon]} size={19} color={color} />;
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
              maxWidth: useTwoColumns ? WIDE_NAVIGATION_SHEET_WIDTH : DESTINATION_BUTTON_WIDTH + 100,
            },
          ]}
          testID="navigation-menu-sheet"
        >
          <View style={styles.sheetHeader}>
            <Text style={[styles.heading, { color: colors.foreground }]}>Choose a page</Text>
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
              useTwoColumns && styles.destinationGrid,
            ]}
            showsVerticalScrollIndicator={false}
            testID="navigation-menu-destinations"
          >
            {DESTINATIONS.map(({ id, label, route, icon }) => {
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
                    { width: useTwoColumns ? '47%' : DESTINATION_BUTTON_WIDTH },
                    { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                  ]}
                  testID={`navigation-destination-${id}`}
                >
                  <DestinationGlyph
                    icon={icon}
                    color={selected ? colors.primary : colors.mutedForeground}
                  />
                  <Text numberOfLines={1} style={[styles.destinationLabel, { color: palette.textColor }]}>
                    {label}
                  </Text>
                  {selected ? <Feather name="check-circle" size={18} color={colors.primary} /> : null}
                </Pressable>
              );
            })}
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
    maxWidth: DESTINATION_BUTTON_WIDTH + 100,
    maxHeight: '90%',
    borderWidth: 1,
    borderRadius: 22,
    paddingTop: 8,
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
  sheetHeader: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heading: { fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.heavy },
  destinationList: { alignItems: 'center', gap: 5, paddingTop: 8, paddingBottom: 2 },
  destinationGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: 8,
    rowGap: 8,
  },
  destination: {
    minHeight: 56,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  destinationLabel: { flex: 1, fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
});
