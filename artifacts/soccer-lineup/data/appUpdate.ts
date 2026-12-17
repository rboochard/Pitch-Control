import Constants from 'expo-constants';
import { NativeModules, Platform } from 'react-native';

const RELEASE_API = 'https://api.github.com/repos/rboochard/Pitch-Control/releases/latest';
// New releases have one phone file for each CPU type:
// Pitch-Control-1.4.0-phone-arm64-v8a.apk and ...-phone-armeabi-v7a.apk.
// Older releases have one phone file with all CPU types inside: -phone.apk.
const PHONE_ASSET_PATTERN = /^Pitch-Control-(.+)-phone(?:-(arm64-v8a|armeabi-v7a))?\.apk$/;
const ABI_ORDER = ['arm64-v8a', 'armeabi-v7a'] as const;
const DOWNLOAD_TIMEOUT_MS = 20_000;

// The APK holds the number that Gradle wrote, so read it from Android at run
// time. The number inside the JS config is fixed when the bundle is made, so
// it can name an older build after an update. The config value covers web.
const androidAppInfo = Platform.OS === 'android'
  ? (NativeModules.AppVersion as { versionName?: string; supportedAbis?: string[] } | undefined)
  : undefined;

export const APP_UPDATE_INSTALLED_VERSION =
  androidAppInfo?.versionName?.trim() || Constants.expoConfig?.version || 'unknown';

export type ReleaseAsset = { name: string; browser_download_url: string };
export type NewestRelease = { tagName: string; phoneVersion: string; phoneAsset: ReleaseAsset };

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

export function compareVersions(left: string, right: string): number {
  const a = versionParts(left);
  const b = versionParts(right);
  for (let index = 0; index < 3; index += 1) {
    if ((a[index] ?? 0) !== (b[index] ?? 0)) return (a[index] ?? 0) < (b[index] ?? 0) ? -1 : 1;
  }
  return 0;
}

/** Picks the phone APK that matches the phone's CPU type. */
export function selectPhoneAsset(
  assets: ReleaseAsset[],
  supportedAbis: string[],
): { asset: ReleaseAsset; phoneVersion: string } | null {
  const candidates: Array<{ asset: ReleaseAsset; phoneVersion: string; abi: string | null }> = [];
  for (const asset of assets) {
    const match = PHONE_ASSET_PATTERN.exec(asset.name);
    if (match) {
      candidates.push({ asset, phoneVersion: match[1], abi: match[2] ?? null });
    }
  }
  if (!candidates.length) return null;
  for (const abi of ABI_ORDER) {
    if (!supportedAbis.includes(abi)) continue;
    const match = candidates.find((candidate) => candidate.abi === abi);
    if (match) return { asset: match.asset, phoneVersion: match.phoneVersion };
  }
  // An older release has one file with all CPU types. If the CPU list is not
  // known, use the 64-bit file, because most phones use it.
  const universal = candidates.find((candidate) => candidate.abi === null);
  if (universal) return { asset: universal.asset, phoneVersion: universal.phoneVersion };
  for (const abi of ABI_ORDER) {
    const match = candidates.find((candidate) => candidate.abi === abi);
    if (match) return { asset: match.asset, phoneVersion: match.phoneVersion };
  }
  return null;
}

export async function fetchNewestRelease(): Promise<NewestRelease> {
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
    const found = selectPhoneAsset(data.assets ?? [], androidAppInfo?.supportedAbis ?? []);
    if (!tagName || !found) {
      throw new Error('The newest release does not have a phone APK yet. Try again after the build ends.');
    }
    return { tagName, phoneVersion: found.phoneVersion, phoneAsset: found.asset };
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('GitHub did not answer in time. Check the connection and try again.');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export function isNewerPhoneRelease(release: NewestRelease | null): boolean {
  return release !== null &&
    compareVersions(release.phoneVersion, APP_UPDATE_INSTALLED_VERSION) > 0;
}

/** Returns the newest release only when it holds a newer phone version. */
export async function checkForNewerPhoneRelease(): Promise<NewestRelease | null> {
  const release = await fetchNewestRelease();
  return isNewerPhoneRelease(release) ? release : null;
}
