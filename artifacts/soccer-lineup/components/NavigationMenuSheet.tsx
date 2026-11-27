import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import React from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText as Text } from '@/components/AppControls';
import { MODAL_SCRIM_COLOR } from '@/constants/colors';
import { APP_ICON_REGISTRY } from '@/constants/iconRegistry';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { useColors } from '@/hooks/useColors';

type NavigationRoute = '/' | '/gameday' | '/team' | '/team/roster' | '/team/stats' | '/practices';
type DestinationIcon = 'matches' | 'lineup' | 'team' | 'practices' | 'overview' | 'roster' | 'stats';

type NavigationMenuSheetProps = {
  visible: boolean;
  onClose: () => void;
};

function DestinationGlyph({
  icon,
  color,
  size = 18,
}: {
  icon: DestinationIcon;
  color: string;
  size?: number;
}) {
  if (icon === 'practices') {
    return <MaterialCommunityIcons name={APP_ICON_REGISTRY.navigation.practices} size={size} color={color} />;
  }
  if (icon === 'matches') {
    return <Feather name={APP_ICON_REGISTRY.navigation.matches} size={size} color={color} />;
  }
  if (icon === 'lineup') {
    return <Feather name={APP_ICON_REGISTRY.navigation.lineup} size={size} color={color} />;
  }
  if (icon === 'team') {
    return <Feather name={APP_ICON_REGISTRY.navigation.teams} size={size} color={color} />;
  }
  if (icon === 'overview') return <Feather name="grid" size={size} color={color} />;
  if (icon === 'roster') return <Feather name="users" size={size} color={color} />;
  return <Feather name="bar-chart-2" size={size} color={color} />;
}

function isRouteSelected(pathname: string, route: NavigationRoute): boolean {
  if (route === '/team') return pathname === '/team' || pathname === '/teams';
  return pathname === route;
}

export function NavigationMenuSheet({ visible, onClose }: NavigationMenuSheetProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const bottomPadding = Platform.OS === 'web' ? 34 : Math.max(insets.bottom, 12);

  const navigate = (route: NavigationRoute) => {
    onClose();
    router.replace(route);
  };

  const renderDestination = (
    id: string,
    label: string,
    route: NavigationRoute,
    icon: DestinationIcon,
    nested = false,
  ) => {
    const selected = isRouteSelected(pathname, route);
    const foreground = selected ? colors.foreground : colors.secondaryForeground;
    return (
      <Pressable
        key={id}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        onPress={() => navigate(route)}
        style={[
          nested ? styles.teamDestination : styles.destination,
          {
            backgroundColor: selected ? colors.primarySoft : colors.card,
            borderColor: selected ? colors.primary : colors.border,
          },
        ]}
        testID={`navigation-destination-${id}`}
      >
        <DestinationGlyph icon={icon} color={selected ? colors.primary : colors.mutedForeground} size={nested ? 16 : 18} />
        <Text numberOfLines={1} style={[nested ? styles.teamDestinationLabel : styles.destinationLabel, { color: foreground }]}>
          {label}
        </Text>
        {selected ? <Text style={[styles.currentLabel, { color: colors.primary }]}>Current</Text> : null}
      </Pressable>
    );
  };

  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
      transparent
      visible={visible}
    >
      <View style={styles.overlay} testID="navigation-menu-overlay">
        <Pressable
          accessibilityLabel="Close page navigation"
          accessibilityRole="button"
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: MODAL_SCRIM_COLOR }]}
          testID="navigation-menu-backdrop"
        />
        <ScrollView
          accessibilityViewIsModal
          contentContainerStyle={[
            styles.sheetContent,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              paddingBottom: Math.max(bottomPadding, 16),
            },
          ]}
          showsVerticalScrollIndicator={false}
          style={styles.sheet}
          testID="navigation-menu-sheet"
        >
          <View style={[styles.handle, { backgroundColor: colors.mutedForeground }]} />
          <View style={styles.headingRow}>
            <View>
              <Text style={[styles.eyebrow, { color: colors.primary }]}>NAVIGATE TO</Text>
              <Text style={[styles.heading, { color: colors.foreground }]}>Your team workspace</Text>
            </View>
            <Pressable
              accessibilityLabel="Close page navigation"
              accessibilityRole="button"
              onPress={onClose}
              style={styles.closeButton}
              testID="navigation-menu-close"
            >
              <Feather name="x" size={19} color={colors.mutedForeground} />
            </Pressable>
          </View>

          <View style={styles.destinationList}>
            {renderDestination('matches', 'Matches', '/gameday', 'matches')}
            {renderDestination('lineup', 'Lineup', '/', 'lineup')}

            <View
              style={[
                styles.teamGroup,
                { backgroundColor: colors.secondary, borderColor: colors.border },
              ]}
              testID="navigation-team-group"
            >
              <View style={styles.teamHeading}>
                <View style={[styles.groupIcon, { backgroundColor: colors.primarySoft }]}>
                  <DestinationGlyph icon="team" color={colors.primary} size={17} />
                </View>
                <Text style={[styles.teamHeadingLabel, { color: colors.foreground }]}>Team</Text>
                <Text style={[styles.pageCount, { color: colors.mutedForeground }]}>3 pages</Text>
              </View>
              <View style={styles.teamDestinations}>
                {renderDestination('team-overview', 'Overview', '/team', 'overview', true)}
                {renderDestination('team-roster', 'Roster', '/team/roster', 'roster', true)}
                {renderDestination('team-stats', 'Stats', '/team/stats', 'stats', true)}
              </View>
            </View>

            {renderDestination('practices', 'Practices', '/practices', 'practices')}
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  sheet: { width: '100%', maxWidth: 560, maxHeight: '82%', borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  sheetContent: { borderWidth: 1, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 16, paddingTop: 10 },
  handle: { width: 42, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 12, opacity: 0.55 },
  headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12 },
  eyebrow: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.heavy, letterSpacing: 1.25 },
  heading: { marginTop: 2, fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.heavy },
  closeButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  destinationList: { gap: 8 },
  destination: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 11, borderWidth: 1, borderRadius: 13, paddingHorizontal: 12 },
  destinationLabel: { flex: 1, fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
  currentLabel: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  teamGroup: { borderWidth: 1, borderRadius: 15, padding: 8, gap: 7 },
  teamHeading: { minHeight: 35, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 2 },
  groupIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  teamHeadingLabel: { flex: 1, fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.heavy },
  pageCount: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  teamDestinations: { flexDirection: 'row', gap: 6, paddingLeft: 38 },
  teamDestination: { minWidth: 0, minHeight: 48, flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, borderWidth: 1, borderRadius: 10, paddingHorizontal: 3 },
  teamDestinationLabel: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
});
