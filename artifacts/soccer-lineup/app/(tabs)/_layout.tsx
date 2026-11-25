import React from 'react';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { Platform, useWindowDimensions } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getInterfaceScaleFactor, getTabBarExtraSpacing, UI_TEXT_SIZE_OPTIONS } from '@/constants/uiPreferences';
import { APP_ICON_REGISTRY } from '@/constants/iconRegistry';
import { useSquadInterfaceScale, useSquadTabBarSpacing, useSquadTextSize } from '@/store/SquadContext';

export default function TabLayout() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const textSize = useSquadTextSize();
  const interfaceScale = getInterfaceScaleFactor(useSquadInterfaceScale());
  const tabBarExtraSpacing = Math.round(getTabBarExtraSpacing(useSquadTabBarSpacing()) * interfaceScale);
  const textScale = (UI_TEXT_SIZE_OPTIONS.find((option) => option.id === textSize)?.scale ?? 1)
    * interfaceScale;
  const isWeb = Platform.OS === 'web';
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const isLandscape = windowWidth > windowHeight;
  const tabBarBaseHeight = isLandscape ? 54 : 62;
  const tabBarIconSize = Math.round((isLandscape ? 18 : 20) * interfaceScale);
  return (
    <Tabs
      initialRouteName="teams"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedForeground,
        tabBarShowLabel: true,
        tabBarLabelStyle: {
          fontSize: Math.round((isLandscape ? 10 : 12) * textScale),
          lineHeight: Math.round((isLandscape ? 14 : 18) * textScale),
          fontWeight: '700',
          marginTop: Math.round((isLandscape ? 1 : 3) * interfaceScale),
        },
        tabBarItemStyle: isWeb
          ? { paddingTop: Math.round(8 * interfaceScale), paddingBottom: Math.round(10 * interfaceScale) }
          : undefined,
        tabBarStyle: {
          position: 'absolute',
          height: (isWeb ? Math.round(84 * interfaceScale) : Math.round(tabBarBaseHeight * interfaceScale) + insets.bottom)
            + tabBarExtraSpacing,
          paddingBottom: (isWeb ? 0 : Math.max(insets.bottom, Math.round((isLandscape ? 4 : 8) * interfaceScale)))
            + tabBarExtraSpacing,
          paddingTop: isWeb ? 0 : Math.round((isLandscape ? 4 : 7) * interfaceScale),
          backgroundColor: colors.card,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          elevation: 0,
        },
      }}
    >
      <Tabs.Screen
        name="stats"
        options={{
          title: 'Stats',
          tabBarIcon: ({ color }) => (
            <Feather name={APP_ICON_REGISTRY.navigation.stats} size={tabBarIconSize} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="teams"
        options={{
          title: 'Teams',
          tabBarIcon: ({ color }) => (
            <Feather name={APP_ICON_REGISTRY.navigation.teams} size={tabBarIconSize} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="roster"
        options={{
          title: 'Roster',
          tabBarIcon: ({ color }) => (
            <Feather name={APP_ICON_REGISTRY.navigation.roster} size={tabBarIconSize} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="index"
        options={{
          title: 'Lineup',
          tabBarIcon: ({ color }) => (
            <Feather name={APP_ICON_REGISTRY.navigation.lineup} size={tabBarIconSize} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="gameday"
        options={{
          title: 'Matches',
          tabBarIcon: ({ color }) => (
            <Feather name={APP_ICON_REGISTRY.navigation.matches} size={tabBarIconSize} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="practices"
        options={{
          title: 'Practices',
          tabBarIcon: ({ color }) => (
            <MaterialCommunityIcons name={APP_ICON_REGISTRY.navigation.practices} size={tabBarIconSize} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{ href: null }}
      />
    </Tabs>
  );
}
