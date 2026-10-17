import React, { useState } from 'react';
import { Feather, Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { useSquad, useSquadInterfaceScale } from '@/store/SquadContext';
import { useColors } from '@/hooks/useColors';
import { KIT_PALETTE } from '@/data/kit';
import { OutlinedText } from './OutlinedText';
import { getInterfaceScaleFactor } from '@/constants/uiPreferences';

export function Jersey({ color, number = '', size = 38 }: { color: string; number?: string; size?: number }) {
  const interfaceScale = getInterfaceScaleFactor(useSquadInterfaceScale());
  const scaledSize = size * interfaceScale;
  return <View style={{ width: scaledSize, height: scaledSize, alignItems: 'center', justifyContent: 'center' }}>
    <Ionicons name="shirt" size={scaledSize} color={color} />
    {!!number && <View style={{ position: 'absolute', top: scaledSize * 0.33 }}>
      <OutlinedText style={{ fontSize: size * 0.3, fontWeight: '800', lineHeight: size * 0.4 }}>{number}</OutlinedText>
    </View>}
  </View>;
}
export function PlayerMarker({ color, number = '', size = 38, shape }: {
  color: string;
  number?: string;
  size?: number;
  shape: 'jersey' | 'circle';
}) {
  const colors = useColors();
  const interfaceScale = getInterfaceScaleFactor(useSquadInterfaceScale());
  const scaledSize = size * interfaceScale;
  if (shape === 'circle') {
    return <View style={{
      width: scaledSize,
      height: scaledSize,
      borderRadius: scaledSize / 2,
      backgroundColor: color,
      borderColor: colors.pitchText,
      borderWidth: Math.max(1, 1.5 * interfaceScale),
      alignItems: 'center',
      justifyContent: 'center',
    }}>
      {!!number && <OutlinedText style={{ fontSize: size * 0.38, fontWeight: '800', lineHeight: size * 0.42 }}>{number}</OutlinedText>}
    </View>;
  }
  return <Jersey color={color} number={number} size={size} />;
}
export function KitColors({ collapsible = true, onHelp }: { collapsible?: boolean; onHelp?: () => void }) {
  const colors = useColors();
  const { kit, setKit, activeTeamId } = useSquad();
  const [open, setOpen] = useState(false);
  const showOptions = !collapsible || open;
  const colorName = (color: string) => KIT_PALETTE.find((item) => item.color === color)?.name ?? color.toUpperCase();
  const teamColorName = colorName(kit.home);
  const keeperColorName = KIT_PALETTE.find((item) => item.color === kit.keeper)?.name ?? kit.keeper.toUpperCase();
  const heading = (
    <>
      <Jersey color={kit.home} number="H" size={27} />
      <Jersey color={kit.away} number="A" size={27} />
      <Jersey color={kit.alternate} number="3" size={27} />
      <Jersey color={kit.keeper} number="1" size={30} />
      <View style={styles.headingCopy}>
        <Text style={[styles.title, { color: colors.foreground }]}>Team kits</Text>
        <Text numberOfLines={1} style={[styles.hint, { color: colors.mutedForeground }]}>
          Home {teamColorName} · Away {colorName(kit.away)} · Alt {colorName(kit.alternate)} · GK {keeperColorName}
        </Text>
      </View>
    </>
  );
  return <View>
    {collapsible ? (
      <View style={styles.headerRow}>
        <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" aria-expanded={open}
          accessibilityLabel={`${open ? 'Hide' : 'Edit'} team and keeper jersey colors`}
          testID="kit-colors-toggle" style={styles.headerToggle}>
          {heading}
        </Pressable>
        {onHelp ? (
          <Pressable accessibilityRole="button" accessibilityLabel="About team jersey colors"
            onPress={onHelp} hitSlop={6} style={styles.helpButton}>
            <Feather name="info" size={17} color={colors.mutedForeground} />
          </Pressable>
        ) : null}
      </View>
    ) : (
      <View style={styles.headerRow} testID="kit-colors-heading">
        <View style={styles.headerToggle}>{heading}</View>
        {onHelp ? (
          <Pressable accessibilityRole="button" accessibilityLabel="About team jersey colors"
            onPress={onHelp} hitSlop={6} style={styles.helpButton}>
            <Feather name="info" size={17} color={colors.mutedForeground} />
          </Pressable>
        ) : null}
      </View>
    )}
    {showOptions && <View style={{ gap: 14, marginTop: 10 }}>
      {(['home', 'away', 'alternate', 'keeper'] as const).map((role) => <ColorChoice key={`${activeTeamId}-${role}`} role={role} value={kit[role]}
        onChange={(color) => setKit({
          ...kit,
          [role]: color,
          ...(role === 'home' ? { outfield: color } : {}),
        })} />)}
    </View>}
  </View>;
}
function ColorChoice({ role, value, onChange }: { role: 'home' | 'away' | 'alternate' | 'keeper'; value: string; onChange: (color: string) => void }) {
  const colors = useColors();
  const [custom, setCustom] = useState('');
  const [error, setError] = useState(false);
  const label = role === 'keeper' ? 'Keeper jersey' : `${role === 'alternate' ? 'Alternate' : role[0].toUpperCase() + role.slice(1)} jersey`;
  return <View>
    <Text style={[styles.title, { color: colors.foreground }]}>{label} · {KIT_PALETTE.find((item) => item.color === value)?.name ?? value}</Text>
    <View style={styles.palette}>{KIT_PALETTE.map((item) =>
      <Pressable key={item.name} accessibilityRole="button" aria-pressed={value === item.color}
        accessibilityLabel={`${label}: ${item.name}`} onPress={() => { onChange(item.color); setError(false); }}
        testID={`kit-${role}-${item.name.toLowerCase()}`} style={[styles.swatchButton, { borderColor: value === item.color ? colors.primary : colors.border }]}>
        <View style={[styles.swatch, { backgroundColor: item.color }]} />
      </Pressable>)}</View>
    <View style={styles.heading}>
      <TextInput placeholder="#RRGGBB" accessibilityLabel={`Custom ${label.toLowerCase()} color`} value={custom}
        autoCapitalize="none" maxLength={7} onChangeText={(value) => { setCustom(value); setError(false); }}
        placeholderTextColor={colors.mutedForeground} testID={`kit-custom-${role}`}
        style={[styles.input, { borderColor: colors.border, color: colors.foreground }]} />
      <Pressable accessibilityRole="button" testID={`kit-custom-apply-${role}`} onPress={() => {
        const valid = /^#[0-9a-f]{6}$/i.test(custom.trim());
        setError(!valid);
        if (valid) onChange(custom.trim().toLowerCase());
      }} style={[styles.apply, { backgroundColor: colors.secondary }]}>
        <Text style={[styles.title, { color: colors.foreground }]}>Apply</Text>
      </Pressable>
    </View>
    {error && <Text accessibilityRole="alert" style={[styles.hint, { color: colors.destructive }]}>Use a six-digit hex color, such as #2563eb.</Text>}
  </View>;
}
const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  headerToggle: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  headingCopy: { flex: 1, minWidth: 0 },
  helpButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  title: { fontSize: 13, fontWeight: '800' },
  hint: { fontSize: 11, lineHeight: 16, marginTop: 3 },
  palette: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginVertical: 6 },
  swatchButton: { width: 40, height: 40, borderWidth: 2, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 26, height: 26, borderRadius: 13 },
  input: { flex: 1, height: 40, borderWidth: 1, borderRadius: 9, paddingHorizontal: 10, fontSize: 12 },
  apply: { paddingHorizontal: 14, height: 40, borderRadius: 9, justifyContent: 'center' },
});
