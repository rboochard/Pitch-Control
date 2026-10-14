import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { AppPressable, AppText as Text } from '@/components/AppControls';
import { OutlinedText } from '@/components/OutlinedText';
import { submenuChoicePalette } from '@/components/submenuChoicePalette';
import { getInterfaceScaleFactor } from '@/constants/uiPreferences';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import type { CardRecipientType } from '@/data/gameday';
import { usePitchColors } from '@/hooks/usePitchColors';
import { useSquad, useSquadInterfaceScale } from '@/store/SquadContext';

interface BenchStaffChoicesProps {
  selected: CardRecipientType | null;
  onSelect: (role: 'coach' | 'assistant-coach') => void;
  testIDPrefix?: string;
  side?: 'team' | 'opponent';
}

function darkenHex(color: string, factor: number): string {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return color;
  const channels = color.slice(1).match(/.{2}/g);
  if (!channels) return color;
  return `#${channels.map((channel) =>
    Math.round(Number.parseInt(channel, 16) * factor).toString(16).padStart(2, '0'),
  ).join('')}`;
}

export function BenchStaffChoices({
  selected,
  onSelect,
  testIDPrefix = 'event-card-staff',
  side = 'team',
}: BenchStaffChoicesProps) {
  const colors = usePitchColors();
  const { kit, lineupDisplay } = useSquad();
  const scale = getInterfaceScaleFactor(useSquadInterfaceScale());
  const markerColor = side === 'team'
    ? darkenHex(kit.outfield, 0.9)
    : darkenHex(colors.mutedForeground, 0.9);

  return (
    <View style={[styles.group, { backgroundColor: colors.secondary, borderColor: colors.border }]} testID={`${testIDPrefix}-bench`}>
      <Text style={[styles.heading, { color: colors.mutedForeground }]}>Bench · staff</Text>
      <View style={styles.options}>
        {([
          { id: 'coach', label: 'Coach', short: 'HC' },
          { id: 'assistant-coach', label: 'Assistant coach', short: 'AC' },
        ] as const).map((staff) => {
          const isSelected = selected === staff.id;
          const palette = submenuChoicePalette(colors, isSelected);
          return (
            <AppPressable
              key={staff.id}
              accessibilityRole="button"
              accessibilityLabel={`Assign card to ${staff.label}`}
              accessibilityState={{ selected: isSelected }}
              aria-pressed={isSelected}
              onPress={() => onSelect(staff.id)}
              style={[
                styles.option,
                {
                  minWidth: 104 * scale,
                  minHeight: 68 * scale,
                  paddingHorizontal: 5 * scale,
                  paddingVertical: 4 * scale,
                  backgroundColor: palette.backgroundColor,
                  borderColor: palette.borderColor,
                },
              ]}
              testID={`${testIDPrefix}-${staff.id}`}
            >
              <CoachMarker
                short={staff.short}
                shape={lineupDisplay.markerShape}
                color={markerColor}
                selected={isSelected}
                scale={scale}
              />
              <Text style={[styles.label, { color: palette.textColor }]}>{staff.label}</Text>
            </AppPressable>
          );
        })}
      </View>
    </View>
  );
}

function CoachMarker({
  short,
  shape,
  color,
  selected,
  scale,
}: {
  short: 'HC' | 'AC';
  shape: 'jersey' | 'circle';
  color: string;
  selected: boolean;
  scale: number;
}) {
  const colors = usePitchColors();
  const lettersStyle = { fontSize: 9 * scale, fontWeight: TEXT_WEIGHT.bold, lineHeight: 11 * scale };

  if (shape === 'circle') {
    return (
      <View style={[
        styles.circle,
        {
          width: 38 * scale,
          height: 38 * scale,
          borderRadius: 19 * scale,
          backgroundColor: darkenHex(color, 0.82),
          borderColor: selected ? colors.primary : colors.border,
          borderWidth: (selected ? 2 : 1) * scale,
        },
      ]}>
        <OutlinedText style={lettersStyle}>{short}</OutlinedText>
      </View>
    );
  }

  return (
    <View style={{ width: 46 * scale, height: 40 * scale, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={46 * scale} height={38 * scale} viewBox="0 0 52 40">
        <Path
          d="M8 25C9 14 17 6 29 6c11 0 18 8 19 19-11-3-24-3-36 1l-5 3c-3 0-4-2-3-4 1-1 2-1 4 0Z"
          fill={color}
          stroke={selected ? colors.primary : colors.border}
          strokeWidth={1.5}
        />
        <Path
          d="M11 25c10-4 25-5 36-1M28 7c-2 5-2 11 0 16"
          fill="none"
          stroke={colors.foreground}
          strokeOpacity={0.32}
          strokeWidth={1}
        />
      </Svg>
      <View style={{ position: 'absolute', top: 13 * scale }}>
        <OutlinedText style={lettersStyle}>{short}</OutlinedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 6, paddingVertical: 5, marginTop: 4, marginBottom: 3, gap: 4 },
  heading: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 0.5, paddingHorizontal: 3 },
  options: { flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'center', gap: 6 },
  option: { flex: 1, borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center', gap: 1 },
  label: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold, textAlign: 'center' },
  circle: { alignItems: 'center', justifyContent: 'center' },
});
