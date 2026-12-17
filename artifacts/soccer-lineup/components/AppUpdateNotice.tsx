import { Feather } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { checkForNewerPhoneRelease } from '@/data/appUpdate';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { useColors } from '@/hooks/useColors';

// A hidden notice stays hidden until the app closes, or until a newer version
// is out.
let hiddenVersion: string | null = null;

/**
 * Checks GitHub for a newer phone version once after app start. If one is
 * ready, a small notice opens the App update settings.
 */
export function AppUpdateNotice({ ready }: { ready: boolean }) {
  const colors = useColors();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const [version, setVersion] = useState<string | null>(null);

  useEffect(() => {
    if (!ready || Platform.OS !== 'android') return;
    let cancelled = false;
    void checkForNewerPhoneRelease()
      .then((release) => {
        if (cancelled || !release || hiddenVersion === release.phoneVersion) return;
        setVersion(release.phoneVersion);
      })
      .catch(() => {
        // The start-up check stays quiet. The App update settings show the
        // error when the coach checks there.
      });
    return () => {
      cancelled = true;
    };
  }, [ready]);

  if (!version) return null;

  const openUpdateSettings = () => {
    if (pathname !== '/settings') {
      router.push({ pathname: '/settings', params: { expand: 'app', returnTo: pathname } });
    }
    setVersion(null);
  };

  const hideNotice = () => {
    hiddenVersion = version;
    setVersion(null);
  };

  return (
    <View
      pointerEvents="box-none"
      style={[styles.overlay, { bottom: Math.max(insets.bottom, 8) + 10 }]}
    >
      <View style={[styles.bar, { backgroundColor: colors.primary, borderColor: colors.primary }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Update ${version} is ready. Open App update settings.`}
          onPress={openUpdateSettings}
          style={styles.action}
          testID="app-update-notice"
        >
          <Feather name="download-cloud" size={15} color={colors.primaryForeground} />
          <Text style={[styles.text, { color: colors.primaryForeground }]}>
            Update {version} ready
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Hide update notice"
          onPress={hideNotice}
          hitSlop={8}
          style={styles.close}
          testID="app-update-notice-dismiss"
        >
          <Feather name="x" size={15} color={colors.primaryForeground} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 999,
    paddingLeft: 13,
    paddingRight: 5,
    minHeight: 36,
    maxWidth: 420,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 6,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 34,
    flexShrink: 1,
  },
  text: {
    fontSize: TEXT_SIZE.small,
    fontWeight: TEXT_WEIGHT.bold,
  },
  close: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 2,
  },
});
