import React, { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationBar } from 'expo-navigation-bar';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { AppUpdateNotice } from '@/components/AppUpdateNotice';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import { Stack, useGlobalSearchParams, usePathname, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SquadProvider, useSquadSelection } from '@/store/SquadContext';
import demoClubArchive from '../test-data/pitch-control-club-demo.json';

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

function RootLayoutNav() {
  const router = useRouter();
  const pathname = usePathname();
  const { matchSetup } = useGlobalSearchParams<{ matchSetup?: string }>();
  const {
    ready,
    activeTeamId,
    players,
    savedTeams,
    clubs,
    teams,
    seasons,
    matches,
    importSeasonArchive,
    loadTeam,
  } = useSquadSelection([
    'ready',
    'activeTeamId',
    'players',
    'savedTeams',
    'clubs',
    'teams',
    'seasons',
    'matches',
    'importSeasonArchive',
    'loadTeam',
  ] as const);
  const startupHandled = useRef(false);
  const previewSeedAttempted = useRef(false);
  const previewRosterSelectionPending = useRef(false);

  useEffect(() => {
    if (
      !__DEV__ ||
      Platform.OS !== 'web' ||
      !ready ||
      previewSeedAttempted.current
    ) return;

    previewSeedAttempted.current = true;
    if (
      activeTeamId ||
      players.length > 0 ||
      savedTeams.length > 0 ||
      clubs.length > 0 ||
      teams.length > 0 ||
      seasons.length > 0 ||
      matches.length > 0
    ) return;

    const result = importSeasonArchive(demoClubArchive);
    if (result.error) {
      console.error(`Could not load preview demo data: ${result.error}`);
      return;
    }
    previewRosterSelectionPending.current = result.added > 0;
  }, [
    activeTeamId,
    clubs.length,
    importSeasonArchive,
    matches.length,
    players.length,
    ready,
    savedTeams.length,
    seasons.length,
    teams.length,
  ]);

  useEffect(() => {
    if (
      !previewRosterSelectionPending.current ||
      activeTeamId ||
      players.length > 0
    ) return;
    const previewRoster = savedTeams.find(
      (team) => team.id === 'pc-demo-roster-northstar-u12-blue-fall-2026',
    );
    if (!previewRoster) return;
    previewRosterSelectionPending.current = false;
    loadTeam(previewRoster.id);
  }, [activeTeamId, loadTeam, players.length, savedTeams]);

  useEffect(() => {
    if (startupHandled.current) return;
    startupHandled.current = true;
    // Root links start at Teams; explicit match-lineup deep links stay intact.
    // This runs once, so subsequently choosing the Lineup tab still opens "/".
    if (pathname === '/' && !matchSetup) router.replace('/team');
  }, [pathname, matchSetup, router]);
  return (
    <>
      <Stack screenOptions={{ headerBackTitle: 'Back' }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="data-transfer" options={{ headerShown: false }} />
        <Stack.Screen name="diagnostics" options={{ headerShown: false }} />
      </Stack>
      <AppUpdateNotice ready={ready} />
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <GestureHandlerRootView>
            <KeyboardProvider>
              <SquadProvider>
                {Platform.OS === 'android' ? <NavigationBar hidden /> : null}
                <RootLayoutNav />
              </SquadProvider>
            </KeyboardProvider>
          </GestureHandlerRootView>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
