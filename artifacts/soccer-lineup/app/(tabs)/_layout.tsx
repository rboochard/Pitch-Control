import React from 'react';
import { Feather } from '@expo/vector-icons';
import { Platform } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { UI_TEXT_SIZE_OPTIONS } from '@/constants/uiPreferences';
import { useSquadTextSize } from '@/store/SquadContext';

export default function TabLayout() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const textSize = useSquadTextSize();
  const textScale = UI_TEXT_SIZE_OPTIONS.find((option) => option.id === textSize)?.scale ?? 1;
  const isWeb = Platform.OS === 'web';
  return (
    <Tabs
      initialRouteName="teams"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedForeground,
        tabBarShowLabel: true,
        tabBarLabelStyle: {
          fontSize: Math.round(12 * textScale),
          lineHeight: Math.round(18 * textScale),
          fontWeight: '700',
          marginTop: 3,
        },
        tabBarItemStyle: isWeb ? { paddingTop: 8, paddingBottom: 10 } : undefined,
        tabBarStyle: {
          position: 'absolute',
          height: isWeb ? 84 : 62 + insets.bottom,
          paddingBottom: isWeb ? 0 : Math.max(insets.bottom, 8),
          paddingTop: isWeb ? 0 : 7,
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
            <Feather name="bar-chart-2" size={20} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="teams"
        options={{
          title: 'Teams',
          tabBarIcon: ({ color }) => (
            <Feather name="folder" size={20} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="roster"
        options={{
          title: 'Roster',
          tabBarIcon: ({ color }) => (
            <Feather name="users" size={20} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="index"
        options={{
          title: 'Lineup',
          tabBarIcon: ({ color }) => (
            <Feather name="layout" size={20} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="gameday"
        options={{
          title: 'Matches',
          tabBarIcon: ({ color }) => (
            <Feather name="calendar" size={20} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="suggestions"
        options={{ href: null, tabBarStyle: { display: 'none' } }}
      />
      <Tabs.Screen
        name="settings"
        options={{ href: null }}
      />
    </Tabs>
  );
}
