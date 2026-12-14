import Constants from 'expo-constants';
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';
import React, { useCallback, useEffect, useState } from 'react';
import { NativeModules, Platform, StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { HelpQuestionMark } from '@/components/HelpTooltip';
import { TOP_MENU_CONTROL_MIN_HEIGHT, TOP_MENU_CONTROL_RADIUS } from '@/components/TopMenuRow';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { useColors } from '@/hooks/useColors';

const RELEASE_API = 'https://api.github.com/repos/rboochard/Pitch-Control/releases/latest';
const PHONE_ASSET_PATTERN = /^Pitch-Control-(.+)-phone\.apk$/;
const CACHED_APK_NAME = 'pitch-control-newest-phone.apk';
const DOWNLOAD_TIMEOUT_MS = 20_000;

// The APK holds the number that Gradle wrote, so read it from Android at run
// time. The number inside the JS config is fixed when the bundle is made, so
// it can name an older build after an update. The config value covers web.
const androidAppInfo = Platform.OS === 'android'
  ? (NativeModules.AppVersion as { versionName?: string } | undefined)
  : undefined;

export const APP_UPDATE_INSTALLED_VERSION =
  androidAppInfo?.versionName?.trim() || Constants.expoConfig?.version || 'unknown';

type ReleaseAsset = { name: string; browser_download_url: string };
type NewestRelease = { tagName: string; phoneVersion: string; phoneAsset: ReleaseAsset };

type UpdateStatus = 'idle' | 'checking' | 'ready' | 'downloading';

function versionParts(value: string): number[] {
  return value
    .replace(/^v/i, '')
    .split(/[.+-]/)
    .slice(0, 3)
    .map((part) => {
      const number = Number.parseInt(part, 10);
      return Number.isFinite(number) ? number : 0;
    });
}

function compareVersions(left: string, right: string): number {
  const a = versionParts(left);
  const b = versionParts(right);
  for (let index = 0; index < 3; index += 1) {
    if ((a[index] ?? 0) !== (b[index] ?? 0)) return (a[index] ?? 0) < (b[index] ?? 0) ? -1 : 1;
  }
  return 0;
}

async function fetchNewestRelease(): Promise<NewestRelease> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DOWNLOAD_TIMEOUT_MS);
  try {
    const response = await fetch(RELEASE_API, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller.signal,
    });
    if (response.status === 404) throw new Error('No release was found for this app.');
    if (!response.ok) throw new Error(`GitHub answered with HTTP ${response.status}. Try again later.`);
    const data = (await response.json()) as { tag_name?: string; assets?: ReleaseAsset[] };
    const tagName = typeof data.tag_name === 'string' ? data.tag_name : '';
    // The file name carries the phone version. It can be older than the tag
    // when only the watch changed, so compare against it, not the tag.
    const found = (data.assets ?? [])
      .map((asset) => ({ asset, match: PHONE_ASSET_PATTERN.exec(asset.name) }))
      .find((entry) => entry.match !== null);
    if (!tagName || !found || !found.match) {
      throw new Error('The newest release does not have a phone APK yet. Try again after the build ends.');
    }
    return { tagName, phoneVersion: found.match[1], phoneAsset: found.asset };
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('GitHub did not answer in time. Check the connection and try again.');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export function AppUpdateSettings({
  wideLayout = false,
  onHelp,
}: {
  wideLayout?: boolean;
  onHelp?: (title: string, text: string) => void;
}) {
  const colors = useColors();
  const [status, setStatus] = useState<UpdateStatus>('idle');
  const [release, setRelease] = useState<NewestRelease | null>(null);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  // Offer the install only when GitHub has a newer phone version. Installing
  // the same version again adds nothing, so the button is not shown at all.
  const updateAvailable = release !== null &&
    compareVersions(release.phoneVersion, APP_UPDATE_INSTALLED_VERSION) > 0;

  const checkForUpdate = useCallback(async () => {
    setStatus('checking');
    setNotice(null);
    try {
      const newest = await fetchNewestRelease();
      setRelease(newest);
      setNotice({
        kind: 'success',
        text: compareVersions(newest.phoneVersion, APP_UPDATE_INSTALLED_VERSION) > 0
          ? `Version ${newest.phoneVersion} is ready to install.`
          : `Version ${newest.phoneVersion} is the newest phone version. Installed: ${APP_UPDATE_INSTALLED_VERSION}.`,
      });
    } catch (error) {
      setRelease(null);
      setNotice({
        kind: 'error',
        text: error instanceof Error ? error.message : 'Could not reach GitHub.',
      });
    } finally {
      setStatus('ready');
    }
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    void checkForUpdate();
  }, [checkForUpdate]);

  const downloadAndInstall = async () => {
    if (!release || !updateAvailable) return;
    if (Platform.OS !== 'android') {
      setNotice({ kind: 'error', text: 'Updates install on the phone only.' });
      return;
    }
    const directory = FileSystem.cacheDirectory;
    if (!directory) {
      setNotice({ kind: 'error', text: 'This device does not have a writable file location.' });
      return;
    }
    setStatus('downloading');
    setNotice({ kind: 'success', text: 'Downloading the new APK. Keep the app open.' });
    try {
      const target = `${directory}${CACHED_APK_NAME}`;
      const existing = await FileSystem.getInfoAsync(target);
      if (existing.exists) await FileSystem.deleteAsync(target, { idempotent: true });
      const download = await FileSystem.downloadAsync(release.phoneAsset.browser_download_url, target);
      if (download.status !== 200) {
        throw new Error(`The download stopped with HTTP ${download.status}. Try again.`);
      }
      const contentUri = await FileSystem.getContentUriAsync(download.uri);
      await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
        data: contentUri,
        type: 'application/vnd.android.package-archive',
        // FLAG_GRANT_READ_URI_PERMISSION lets the installer read the file.
        flags: 1,
      });
      setNotice({
        kind: 'success',
        text: 'The Android installer is open. Tap Install to finish. Your saved data stays.',
      });
    } catch (error) {
      setNotice({
        kind: 'error',
        text: error instanceof Error
          ? error.message
          : 'The download or the installer did not start. Use the browser instead.',
      });
    } finally {
      setStatus('ready');
    }
  };

  const busy = status === 'checking' || status === 'downloading';
  const actionLabel = status === 'downloading'
    ? 'Downloading…'
    : status === 'checking' ? 'Checking…' : 'Download and install';

  return (
    <View style={styles.panel} testID="app-update-panel">
      <View style={[styles.row, wideLayout && styles.rowWide]}>
        <View style={styles.copy}>
          <View style={styles.titleRow}>
            <Text style={[styles.title, { color: colors.foreground }]}>
              Installed version {APP_UPDATE_INSTALLED_VERSION}
            </Text>
            {onHelp ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="About app updates"
                hitSlop={6}
                style={styles.helpButton}
                onPress={() => onHelp(
                  'App update',
                  'Download the newest phone APK from the newest GitHub release and open the Android installer. Android asks once to allow installs from this app. The update keeps your saved data.',
                )}
                testID="app-update-help"
              >
                <HelpQuestionMark />
              </Pressable>
            ) : null}
          </View>
          <Text style={[styles.description, { color: colors.mutedForeground }]}>
            {release
              ? `Newest phone version: ${release.phoneVersion}`
              : 'The app reads the newest release from GitHub.'}
          </Text>
        </View>
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Check for a newer version on GitHub"
            onPress={checkForUpdate}
            disabled={busy}
            style={[
              styles.button,
              { backgroundColor: colors.secondary, borderColor: colors.border, opacity: busy ? 0.6 : 1 },
            ]}
            testID="check-for-update"
          >
            <Text style={[styles.buttonText, { color: colors.foreground }]}>Check</Text>
          </Pressable>
          {updateAvailable ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Download the newest APK and open the Android installer"
              onPress={downloadAndInstall}
              disabled={busy}
              style={[
                styles.button,
                {
                  backgroundColor: colors.primary,
                  borderColor: colors.primary,
                  opacity: busy ? 0.55 : 1,
                },
              ]}
              testID="install-update"
            >
              <Text style={[styles.buttonText, { color: colors.primaryForeground }]}>{actionLabel}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
      {notice ? (
        <Text
          accessibilityRole={notice.kind === 'error' ? 'alert' : undefined}
          style={[styles.notice, { color: notice.kind === 'error' ? colors.destructive : colors.primary }]}
          testID="app-update-notice"
        >
          {notice.text}
        </Text>
      ) : null}
      <Text style={[styles.description, { color: colors.mutedForeground }]}>
        Android asks once to allow installs from Pitch Control. The app uses the same
        signing key, so the update keeps your saved data and the watch link.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 8 },
  row: { gap: 8 },
  rowWide: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  copy: { flex: 1, minWidth: 0, gap: 3 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  title: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.semibold },
  description: { fontSize: TEXT_SIZE.small, lineHeight: 19 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  button: {
    minHeight: TOP_MENU_CONTROL_MIN_HEIGHT,
    paddingHorizontal: 13,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: TOP_MENU_CONTROL_RADIUS,
  },
  buttonText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
  notice: { fontSize: TEXT_SIZE.small, lineHeight: 18, fontWeight: TEXT_WEIGHT.semibold },
  helpButton: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
});
