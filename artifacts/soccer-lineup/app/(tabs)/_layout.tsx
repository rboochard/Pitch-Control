import React from 'react';
import { Tabs } from 'expo-router';
import { WideControlPaneProvider } from '@/components/WideControlPane';

export default function TabLayout() {
  return (
    <WideControlPaneProvider>
      <Tabs
        initialRouteName="team"
        screenOptions={{
          headerShown: false,
          tabBarStyle: { display: 'none' },
        }}
      >
        <Tabs.Screen
          name="gameday"
          options={{ title: 'Matches' }}
        />
        <Tabs.Screen
          name="index"
          options={{ title: 'Lineup' }}
        />
        <Tabs.Screen
          name="team"
          options={{ title: 'Team' }}
        />
        <Tabs.Screen
          name="practices"
          options={{ title: 'Practices' }}
        />
        <Tabs.Screen name="stats" options={{ href: null }} />
        <Tabs.Screen name="teams" options={{ href: null }} />
        <Tabs.Screen name="roster" options={{ href: null }} />
        <Tabs.Screen name="calendar" options={{ href: null }} />
        <Tabs.Screen
          name="settings"
          options={{ href: null }}
        />
      </Tabs>
    </WideControlPaneProvider>
  );
}
