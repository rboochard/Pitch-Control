import React, { useState } from 'react';
import { Feather, Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { useSquad, useSquadInterfaceScale } from '@/store/SquadContext';
import { useColors } from '@/hooks/useColors';
import {
  DEFAULT_FIELD_KIT_COUNT,
  getFieldKitOptions,
  KIT_PALETTE,
  MAX_FIELD_KIT_COUNT,
  MIN_FIELD_KIT_COUNT,
  type KitChoice,
} from '@/data/kit';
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
  const fieldKitCount = kit.fieldKitCount ?? DEFAULT_FIELD_KIT_COUNT;
  const fieldOptions = getFieldKitOptions(kit);
  const numberedOptions = fieldOptions.slice(2);
  const previewOptions = [
    ...fieldOptions.slice(0, 2).map((option) => ({
      id: option.id,
      number: option.id === 'home' ? 'H' : 'A',
      color: option.color,
    })),
    { id: 'keeper', number: 'GK', color: kit.keeper },
    ...(numberedOptions.slice(0, 1).map((option) => ({ id: option.id, number: option.label, color: option.color }))),
  ];
  const updateKitColor = (id: KitChoice | 'keeper', color: string) => {
    const next = { ...kit };
    if (id === 'keeper') {
      next.keeper = color;
    } else if (id === 'home') {
      next.home = color;
      next.outfield = color;
    } else if (id === 'away') {
      next.away = color;
    } else if (id === 'alternate') {
      next.alternate = color;
    } else {
      const number = Number(id.slice('numbered-'.length));
      const numberedFieldKits = [...(kit.numberedFieldKits ?? [])];
      numberedFieldKits[number - 4] = color;
      next.numberedFieldKits = numberedFieldKits;
    }
    setKit(next);
  };
  const colorChoices = [
    ...fieldOptions.slice(0, 2).map((option) => ({
      id: option.id,
      label: option.label,
      value: option.color,
    })),
    { id: 'keeper' as const, label: 'Goalkeeper (GK)', value: kit.keeper },
    ...numberedOptions.map((option) => ({
      id: option.id,
      label: option.label,
      value: option.color,
    })),
  ];
  const canDecrease = fieldKitCount > MIN_FIELD_KIT_COUNT;
  const canIncrease = fieldKitCount < MAX_FIELD_KIT_COUNT;
  const heading = (
    <>
      {previewOptions.map((option) => (
        <Jersey key={`${option.id}-${activeTeamId}`} color={option.color} number={option.number} size={27} />
      ))}
      <View style={styles.headingCopy}>
        <Text style={[styles.title, { color: colors.foreground }]}>Team kits</Text>
        <Text numberOfLines={1} style={[styles.hint, { color: colors.mutedForeground }]}>
          {fieldOptions.slice(0, 2).map((option) => `${option.id === 'home' ? 'H' : 'A'} ${colorName(option.color)}`).join(' · ')} · GK {colorName(kit.keeper)}{numberedOptions.slice(0, 2).map((option) => ` · ${option.label} ${colorName(option.color)}`).join('')}{numberedOptions.length > 2 ? ` · +${numberedOptions.length - 2}` : ''}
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
      <View style={[styles.countRow, { backgroundColor: colors.background, borderColor: colors.border }]} testID="kit-field-count-control">
        <View style={styles.countCopy}>
          <Text style={[styles.title, { color: colors.foreground }]}>Field kits</Text>
          <Text style={[styles.hint, { color: colors.mutedForeground }]}>Home, Away, then numbered · 1 GK kit separate</Text>
        </View>
        <View style={styles.countControls}>
          <Pressable accessibilityRole="button" accessibilityLabel="Fewer field kits" accessibilityState={{ disabled: !canDecrease }} disabled={!canDecrease}
            onPress={() => setKit({ ...kit, fieldKitCount: Math.max(MIN_FIELD_KIT_COUNT, fieldKitCount - 1) })}
            style={[styles.countButton, { backgroundColor: canDecrease ? colors.secondary : colors.background, borderColor: colors.border, opacity: canDecrease ? 1 : 0.5 }]}
            testID="kit-field-count-decrease">
            <Feather name="minus" size={16} color={canDecrease ? colors.foreground : colors.mutedForeground} />
          </Pressable>
          <Text style={[styles.countValue, { color: colors.primary }]} testID="kit-field-count-value">{fieldKitCount}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="More field kits" accessibilityState={{ disabled: !canIncrease }} disabled={!canIncrease}
            onPress={() => setKit({ ...kit, fieldKitCount: Math.min(MAX_FIELD_KIT_COUNT, fieldKitCount + 1) })}
            style={[styles.countButton, { backgroundColor: canIncrease ? colors.secondary : colors.background, borderColor: colors.border, opacity: canIncrease ? 1 : 0.5 }]}
            testID="kit-field-count-increase">
            <Feather name="plus" size={16} color={canIncrease ? colors.foreground : colors.mutedForeground} />
          </Pressable>
        </View>
      </View>
      {colorChoices.map((choice) => <ColorChoice
        key={`${activeTeamId}-${choice.id}`}
        id={choice.id}
        label={choice.label}
        value={choice.value}
        onChange={(color) => updateKitColor(choice.id, color)}
      />)}
    </View>}
  </View>;
}
function ColorChoice({ id, label, value, onChange }: {
  id: KitChoice | 'keeper';
  label: string;
  value: string;
  onChange: (color: string) => void;
}) {
  const colors = useColors();
  const [custom, setCustom] = useState('');
  const [error, setError] = useState(false);
  return <View>
    <Text style={[styles.title, { color: colors.foreground }]}>{label} · {KIT_PALETTE.find((item) => item.color === value)?.name ?? value}</Text>
    <View style={styles.palette}>{KIT_PALETTE.map((item) =>
      <Pressable key={item.name} accessibilityRole="button" aria-pressed={value === item.color}
        accessibilityLabel={`${label}: ${item.name}`} onPress={() => { onChange(item.color); setError(false); }}
         testID={`kit-${id}-${item.name.toLowerCase()}`} style={[styles.swatchButton, { borderColor: value === item.color ? colors.primary : colors.border }]}>
        <View style={[styles.swatch, { backgroundColor: item.color }]} />
      </Pressable>)}</View>
    <View style={styles.heading}>
      <TextInput placeholder="#RRGGBB" accessibilityLabel={`Custom ${label.toLowerCase()} color`} value={custom}
        autoCapitalize="none" maxLength={7} onChangeText={(value) => { setCustom(value); setError(false); }}
         placeholderTextColor={colors.mutedForeground} testID={`kit-custom-${id}`}
        style={[styles.input, { borderColor: colors.border, color: colors.foreground }]} />
       <Pressable accessibilityRole="button" testID={`kit-custom-apply-${id}`} onPress={() => {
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
  countRow: { minHeight: 54, borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  countCopy: { flex: 1, minWidth: 0 },
  countControls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  countButton: { width: 34, height: 34, borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  countValue: { minWidth: 18, textAlign: 'center', fontSize: 15, fontWeight: '800' },
  title: { fontSize: 13, fontWeight: '800' },
  hint: { fontSize: 11, lineHeight: 16, marginTop: 3 },
  palette: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginVertical: 6 },
  swatchButton: { width: 40, height: 40, borderWidth: 2, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 26, height: 26, borderRadius: 13 },
  input: { flex: 1, height: 40, borderWidth: 1, borderRadius: 9, paddingHorizontal: 10, fontSize: 12 },
  apply: { paddingHorizontal: 14, height: 40, borderRadius: 9, justifyContent: 'center' },
});
