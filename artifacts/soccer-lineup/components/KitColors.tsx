import React, { useMemo, useState } from 'react';
import { Feather, Ionicons } from '@expo/vector-icons';
import { PanResponder, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { HelpQuestionMark } from '@/components/HelpTooltip';
import { DisclosureChevron } from '@/components/DisclosureChevron';
import { DisclosureContent } from '@/components/DisclosureContent';
import { useSquad, useSquadInterfaceScale } from '@/store/SquadContext';
import { useColors } from '@/hooks/useColors';
import { nestedSubmenuTogglePalette, submenuChoicePalette } from '@/components/submenuChoicePalette';
import { TOP_MENU_CONTROL_RADIUS } from '@/components/TopMenuRow';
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
import { TEXT_ROLE_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';

const COMMON_COLOR_NAMES = ['White', 'Black', 'Blue', 'Red'];
const COMMON_COLORS = COMMON_COLOR_NAMES
  .map((name) => KIT_PALETTE.find((item) => item.name === name))
  .filter((item): item is (typeof KIT_PALETTE)[number] => !!item);
const MORE_COLORS = KIT_PALETTE.filter((item) => !COMMON_COLOR_NAMES.includes(item.name));

function nestedControlSurface(colors: ReturnType<typeof useColors>) {
  const parse = (value: string) => {
    const match = value.match(/^#?([0-9a-f]{6})$/i);
    if (!match) return null;
    return [0, 2, 4].map((offset) => Number.parseInt(match[1].slice(offset, offset + 2), 16));
  };
  const luminance = (value: string) => {
    const channels = parse(value);
    if (!channels) return 0;
    const [red, green, blue] = channels.map((channel) => {
      const normalized = channel / 255;
      return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
    });
    return red * 0.2126 + green * 0.7152 + blue * 0.0722;
  };

  const base = parse(colors.secondary);
  if (!base) return colors.secondary;
  const target = [colors.foreground, colors.background, colors.muted]
    .filter((color) => luminance(color) < luminance(colors.secondary))
    .sort((left, right) => luminance(left) - luminance(right))[0];
  const targetChannels = target ? parse(target) : null;
  if (!targetChannels) return colors.secondary;
  return `#${base.map((channel, index) =>
    Math.round(channel + (targetChannels[index] - channel) * 0.12)
      .toString(16)
      .padStart(2, '0'),
  ).join('')}`;
}

function rgbHex(red: number, green: number, blue: number) {
  return `#${[red, green, blue].map((part) => Math.max(0, Math.min(255, Math.round(part))).toString(16).padStart(2, '0')).join('')}`;
}

function hexRgb(hex: string) {
  const match = hex.match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  return match ? [parseInt(match[1], 16), parseInt(match[2], 16), parseInt(match[3], 16)] : [255, 255, 255];
}

function hexHsv(hex: string) {
  const [red, green, blue] = hexRgb(hex).map((part) => part / 255);
  const high = Math.max(red, green, blue);
  const low = Math.min(red, green, blue);
  const delta = high - low;
  let hue = 0;
  if (delta) {
    if (high === red) hue = 60 * (((green - blue) / delta) % 6);
    else if (high === green) hue = 60 * ((blue - red) / delta + 2);
    else hue = 60 * ((red - green) / delta + 4);
  }
  return { hue: (hue + 360) % 360, saturation: high === 0 ? 0 : delta / high };
}

function hsvHex(hue: number, saturation: number, value: number) {
  const chroma = value * saturation;
  const x = chroma * (1 - Math.abs(((hue / 60) % 2) - 1));
  const match = value - chroma;
  const sector = Math.floor(hue / 60);
  const channels = sector === 0 ? [chroma, x, 0]
    : sector === 1 ? [x, chroma, 0]
      : sector === 2 ? [0, chroma, x]
        : sector === 3 ? [0, x, chroma]
          : sector === 4 ? [x, 0, chroma]
            : [chroma, 0, x];
  return rgbHex(...channels.map((channel) => (channel + match) * 255) as [number, number, number]);
}

function colorWheelSegment(index: number) {
  const start = (index * 5 - 90) * Math.PI / 180;
  const end = ((index + 1) * 5 - 90) * Math.PI / 180;
  const x1 = 50 + 50 * Math.cos(start);
  const y1 = 50 + 50 * Math.sin(start);
  const x2 = 50 + 50 * Math.cos(end);
  const y2 = 50 + 50 * Math.sin(end);
  return `M 50 50 L ${x1} ${y1} A 50 50 0 0 1 ${x2} ${y2} Z`;
}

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
export function KitColors({
  collapsible = true,
  showTitle = true,
  onHelp,
}: {
  collapsible?: boolean;
  showTitle?: boolean;
  onHelp?: () => void;
}) {
  const colors = useColors();
  const quantitySurface = nestedControlSurface(colors);
  const { kit, setKit, activeTeamId } = useSquad();
  const [open, setOpen] = useState(false);
  const showOptions = !collapsible || open;
  const fieldKitCount = kit.fieldKitCount ?? DEFAULT_FIELD_KIT_COUNT;
  const fieldOptions = getFieldKitOptions(kit);
  const previewOptions = [
    ...fieldOptions.map((option) => ({
      id: option.id,
      number: option.abbreviation,
      color: option.color,
    })),
    { id: 'keeper', number: 'GK', color: kit.keeper },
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
    if (!KIT_PALETTE.some((item) => item.color === color)) {
      next.customColors = [...new Set([...(kit.customColors ?? []), color.toLowerCase()])].slice(-20);
    }
    setKit(next);
  };
  const colorChoices = [
    ...fieldOptions.map((option) => ({
      id: option.id,
      label: option.label,
      value: option.color,
    })),
    { id: 'keeper' as const, label: 'Goalkeeper (GK)', value: kit.keeper },
  ];
  const canDecrease = fieldKitCount > MIN_FIELD_KIT_COUNT;
  const canIncrease = fieldKitCount < MAX_FIELD_KIT_COUNT;
  return <View>
    <View style={styles.kitHeader} testID="kit-colors-heading">
      {showTitle ? (
        <View style={styles.titleRow}>
          {collapsible ? (
            <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" aria-expanded={open}
              accessibilityState={{ expanded: open }}
              accessibilityLabel={`${open ? 'Hide' : 'Edit'} team kits`}
              testID="kit-colors-toggle"
              style={[
                styles.sectionToggle,
                { backgroundColor: nestedSubmenuTogglePalette(colors, open).backgroundColor, borderColor: nestedSubmenuTogglePalette(colors, open).borderColor },
              ]}>
              <Text style={[styles.title, { color: colors.foreground, fontSize: TEXT_ROLE_SIZE.cardHeading, fontWeight: TEXT_WEIGHT.bold }]}>Team Kits</Text>
              <DisclosureChevron expanded={open} size={17} color={nestedSubmenuTogglePalette(colors, open).chevronColor} />
            </Pressable>
          ) : (
            <View style={styles.sectionToggle}>
              <Text style={[styles.title, { color: colors.foreground, fontSize: TEXT_ROLE_SIZE.cardHeading, fontWeight: TEXT_WEIGHT.bold }]}>Team Kits</Text>
            </View>
          )}
          {onHelp ? (
            <Pressable accessibilityRole="button" accessibilityLabel="About team kits"
              onPress={onHelp} hitSlop={6} style={styles.helpButton}>
              <HelpQuestionMark />
            </Pressable>
          ) : null}
        </View>
      ) : null}
      <View style={styles.previewRow} testID="kit-colors-preview">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.previewList}>
          {previewOptions.map((option) => (
            <Jersey key={`${option.id}-${activeTeamId}`} color={option.color} number={option.number} size={29} />
          ))}
        </ScrollView>
        {!showTitle && onHelp ? (
          <Pressable accessibilityRole="button" accessibilityLabel="About team kits"
            onPress={onHelp} hitSlop={6} style={styles.helpButton}>
            <HelpQuestionMark />
          </Pressable>
        ) : null}
      </View>
    </View>
    <DisclosureContent expanded={showOptions} contentStyle={{ gap: 14, marginTop: 10 }}>
      <View style={[styles.countRow, { backgroundColor: quantitySurface, borderColor: colors.border }]} testID="kit-field-count-control">
        <View style={styles.countCopy}>
          <Text style={[styles.title, { color: colors.foreground }]}>Kit Quantity</Text>
          <Text style={[styles.hint, { color: colors.mutedForeground }]}>Goalkeeper kit is separate</Text>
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
        customColors={kit.customColors ?? []}
        onChange={(color) => updateKitColor(choice.id, color)}
      />)}
    </DisclosureContent>
  </View>;
}
function ColorChoice({ id, label, value, customColors, onChange }: {
  id: KitChoice | 'keeper';
  label: string;
  value: string;
  customColors: string[];
  onChange: (color: string) => void;
}) {
  const colors = useColors();
  const [moreOpen, setMoreOpen] = useState(false);
  const [customMode, setCustomMode] = useState<'hex' | 'rgb' | 'wheel'>('hex');
  const [custom, setCustom] = useState(value);
  const [rgb, setRgb] = useState(() => hexRgb(value).map(String));
  const [error, setError] = useState(false);
  const colorName = KIT_PALETTE.find((item) => item.color === value)?.name ?? value.toUpperCase();
  const customPalette = customColors.filter((color) => !KIT_PALETTE.some((item) => item.color === color));
  const applyCustomColor = () => {
    let nextColor = custom.trim().toLowerCase();
    if (customMode === 'rgb') {
      const parts = rgb.map((part) => part.trim());
      if (parts.some((part) => !/^\d{1,3}$/.test(part) || Number(part) > 255)) {
        setError(true);
        return;
      }
      nextColor = rgbHex(Number(parts[0]), Number(parts[1]), Number(parts[2]));
    }
    if (!/^#[0-9a-f]{6}$/i.test(nextColor)) {
      setError(true);
      return;
    }
    onChange(nextColor);
    setCustom(nextColor);
    setRgb(hexRgb(nextColor).map(String));
    setError(false);
  };
  const selectColor = (color: string) => {
    onChange(color);
    setCustom(color);
    setRgb(hexRgb(color).map(String));
    setError(false);
  };
  const setWheelColor = (color: string) => {
    setCustom(color);
    setRgb(hexRgb(color).map(String));
    setError(false);
  };
  const validDraft = /^#[0-9a-f]{6}$/i.test(custom) ? custom : value;
  return <View>
    <View style={styles.choiceHeader}>
      <Text style={[styles.title, { color: colors.foreground }]}>{titleCaseHeader(label)}</Text>
      <View style={[styles.currentSwatch, { backgroundColor: value, borderColor: colors.border }]} />
      <Text style={[styles.hint, styles.currentColor, { color: colors.mutedForeground }]}>{colorName}</Text>
    </View>
    <View style={styles.paletteLine}>
      {COMMON_COLORS.map((item) => (
        <Pressable key={item.name} accessibilityRole="button" aria-pressed={value === item.color}
          accessibilityLabel={`${label}: ${item.name}`} onPress={() => selectColor(item.color)}
          testID={`kit-${id}-${item.name.toLowerCase()}`}
          style={[styles.swatchButton, { borderColor: value === item.color ? colors.primary : colors.border }]}>
          <View style={[styles.swatch, { backgroundColor: item.color }]} />
        </Pressable>
      ))}
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: moreOpen }} aria-expanded={moreOpen}
        accessibilityLabel={`${moreOpen ? 'Hide' : 'Show'} more ${label.toLowerCase()} colors`}
        onPress={() => setMoreOpen((current) => !current)}
        style={[
          styles.moreButton,
          {
            backgroundColor: nestedSubmenuTogglePalette(colors, moreOpen).backgroundColor,
            borderColor: nestedSubmenuTogglePalette(colors, moreOpen).borderColor,
          },
        ]}
        testID={`kit-more-${id}`}>
        <Text style={[styles.moreText, { color: nestedSubmenuTogglePalette(colors, moreOpen).textColor }]}>More</Text>
        <DisclosureChevron expanded={moreOpen} size={14} color={nestedSubmenuTogglePalette(colors, moreOpen).chevronColor} />
      </Pressable>
    </View>
    <DisclosureContent expanded={moreOpen}>
      <View
        style={[styles.morePanel, { backgroundColor: colors.background, borderColor: colors.border }]}
        testID={`kit-more-panel-${id}`}
      >
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.paletteLine}>
          {MORE_COLORS.map((item) => (
            <Pressable key={item.name} accessibilityRole="button" aria-pressed={value === item.color}
              accessibilityLabel={`${label}: ${item.name}`} onPress={() => selectColor(item.color)}
              testID={`kit-${id}-${item.name.toLowerCase()}`}
              style={[styles.swatchButton, { borderColor: value === item.color ? colors.primary : colors.border }]}>
              <View style={[styles.swatch, { backgroundColor: item.color }]} />
            </Pressable>
          ))}
          {customPalette.map((color) => (
            <Pressable key={color} accessibilityRole="button" aria-pressed={value === color}
              accessibilityLabel={`${label}: custom ${color}`} onPress={() => selectColor(color)}
              testID={`kit-${id}-custom-${color.slice(1)}`}
              style={[styles.swatchButton, { borderColor: value === color ? colors.primary : colors.border }]}>
              <View style={[styles.swatch, { backgroundColor: color }]} />
            </Pressable>
          ))}
        </ScrollView>
        <View style={styles.customHeader}>
          <Text style={[styles.title, { color: colors.foreground }]}>Custom Color</Text>
          <View style={styles.customModes}>
            {([
              { id: 'hex', label: 'Hex' },
              { id: 'rgb', label: 'RGB' },
              { id: 'wheel', label: 'Wheel' },
            ] as const).map((option) => {
              const selected = customMode === option.id;
              const palette = submenuChoicePalette(colors, selected);
              return (
                <Pressable key={option.id} accessibilityRole="button" accessibilityState={{ selected }} aria-pressed={selected}
                  onPress={() => setCustomMode(option.id)}
                  style={[styles.modeButton, { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor }]}>
                  <Text style={[styles.moreText, { color: palette.textColor }]}>{option.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        {customMode === 'hex' ? (
          <View style={styles.heading}>
            <TextInput placeholder="#RRGGBB" accessibilityLabel={`Custom ${label.toLowerCase()} color in hex`} value={custom}
              autoCapitalize="characters" maxLength={7} onChangeText={(next) => { setCustom(next); setError(false); }}
              placeholderTextColor={colors.mutedForeground} testID={`kit-custom-${id}`}
              style={[styles.input, { borderColor: colors.border, color: colors.foreground }]} />
            <Pressable accessibilityRole="button" testID={`kit-custom-apply-${id}`} onPress={applyCustomColor}
              style={[styles.apply, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
              <Text style={[styles.title, { color: colors.foreground }]}>Apply</Text>
            </Pressable>
          </View>
        ) : null}
        {customMode === 'rgb' ? (
          <View style={styles.heading}>
            {rgb.map((part, index) => (
              <TextInput key={index} keyboardType="numeric" maxLength={3} value={part}
                accessibilityLabel={`${['Red', 'Green', 'Blue'][index]} color value`}
                onChangeText={(next) => {
                  const updated = [...rgb];
                  updated[index] = next;
                  setRgb(updated);
                  setError(false);
                }}
                placeholder={['R', 'G', 'B'][index]} placeholderTextColor={colors.mutedForeground}
                style={[styles.rgbInput, { borderColor: colors.border, color: colors.foreground }]}
              />
            ))}
            <Pressable accessibilityRole="button" testID={`kit-custom-apply-${id}`} onPress={applyCustomColor}
              style={[styles.apply, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
              <Text style={[styles.title, { color: colors.foreground }]}>Apply</Text>
            </Pressable>
          </View>
        ) : null}
        {customMode === 'wheel' ? (
          <View style={styles.wheelRow}>
            <ColorWheel color={validDraft} onChange={setWheelColor} />
            <View style={styles.wheelActions}>
              <View style={[styles.wheelPreview, { backgroundColor: validDraft, borderColor: colors.border }]} />
              <Text style={[styles.hint, { color: colors.mutedForeground }]}>{validDraft.toUpperCase()}</Text>
              <Pressable accessibilityRole="button" testID={`kit-custom-apply-${id}`} onPress={applyCustomColor}
                style={[styles.apply, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
                <Text style={[styles.title, { color: colors.foreground }]}>Apply</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>
    </DisclosureContent>
    {error && <Text accessibilityRole="alert" style={[styles.hint, { color: colors.destructive }]}>Use a six-digit hex color, such as #2563eb.</Text>}
  </View>;
}

function ColorWheel({ color, onChange }: { color: string; onChange: (hex: string) => void }) {
  const marker = hexHsv(color);
  const radians = (marker.hue - 90) * Math.PI / 180;
  const markerX = 50 + Math.min(1, marker.saturation) * 43 * Math.cos(radians);
  const markerY = 50 + Math.min(1, marker.saturation) * 43 * Math.sin(radians);
  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (event) => choose(event.nativeEvent.locationX, event.nativeEvent.locationY),
    onPanResponderMove: (event) => choose(event.nativeEvent.locationX, event.nativeEvent.locationY),
  }), [onChange]);
  function choose(x: number, y: number) {
    const dx = x - 76;
    const dy = y - 76;
    const radius = Math.min(1, Math.sqrt(dx * dx + dy * dy) / 70);
    const angle = (Math.atan2(dy, dx) * 180 / Math.PI + 90 + 360) % 360;
    onChange(hsvHex(angle, radius, 0.95));
  }
  return (
    <View {...responder.panHandlers} style={styles.wheelTouch} accessibilityRole="adjustable" accessibilityLabel="Color wheel">
      <Svg width={152} height={152} viewBox="0 0 100 100">
        {Array.from({ length: 72 }, (_, index) => (
          <Path key={index} d={colorWheelSegment(index)} fill={hsvHex(index * 5, 1, 1)} />
        ))}
        <Defs>
          <RadialGradient id="kitWheelSaturation" cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
            <Stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx="50" cy="50" r="50" fill="url(#kitWheelSaturation)" />
        <Circle cx={markerX} cy={markerY} r="5" fill={color} stroke="#ffffff" strokeWidth="2" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  kitHeader: { gap: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  sectionToggle: { flex: 1, minWidth: 0, minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 9, paddingHorizontal: 12, borderWidth: 1, borderRadius: TOP_MENU_CONTROL_RADIUS },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  previewList: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingRight: 4 },
  helpButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  choiceHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 28 },
  currentColor: { marginTop: 0 },
  currentSwatch: { width: 16, height: 16, borderRadius: 5, borderWidth: 1, marginLeft: 'auto' },
  paletteLine: { flexDirection: 'row', flexWrap: 'nowrap', alignItems: 'center', gap: 5 },
  moreButton: { minWidth: 67, height: 36, borderWidth: 1, borderRadius: 9, paddingHorizontal: 7, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3 },
  moreText: { fontSize: 11, fontWeight: '800' },
  morePanel: { borderWidth: 1, borderRadius: 11, padding: 8, gap: 9, marginTop: 5 },
  customHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  customModes: { flexDirection: 'row', gap: 4 },
  modeButton: { minHeight: 31, paddingHorizontal: 10, borderWidth: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 40 },
  countRow: { minHeight: 54, borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  countCopy: { flex: 1, minWidth: 0 },
  countControls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  countButton: { width: 34, height: 34, borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  countValue: { minWidth: 18, textAlign: 'center', fontSize: 15, fontWeight: '800' },
  title: { fontSize: 13, fontWeight: '800' },
  hint: { fontSize: 11, lineHeight: 16, marginTop: 3 },
  swatchButton: { width: 34, height: 34, flexShrink: 0, borderWidth: 2, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 24, height: 24, borderRadius: 12 },
  input: { flex: 1, height: 38, borderWidth: 1, borderRadius: 9, paddingHorizontal: 10, fontSize: 12 },
  rgbInput: { flex: 1, minWidth: 42, height: 38, borderWidth: 1, borderRadius: 9, paddingHorizontal: 5, fontSize: 12, textAlign: 'center' },
  apply: { paddingHorizontal: 13, height: 38, borderWidth: 1, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  wheelRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  wheelTouch: { width: 152, height: 152 },
  wheelActions: { flex: 1, alignItems: 'center', gap: 6 },
  wheelPreview: { width: 38, height: 38, borderWidth: 1, borderRadius: 9 },
});
