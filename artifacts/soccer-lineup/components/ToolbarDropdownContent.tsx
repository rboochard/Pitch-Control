import React from 'react';
import { Feather } from '@expo/vector-icons';
import { StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import { AppText as Text } from '@/components/AppControls';

type FeatherName = React.ComponentProps<typeof Feather>['name'];

export function ToolbarDropdownContent({
  icon,
  label,
  expanded,
  iconColor,
  textColor,
  chevronColor,
  labelStyle,
  testID,
  labelTestID,
  leadingAccessory,
  iconSize = 15,
  chevronSize = 14,
}: {
  icon: FeatherName;
  label: string;
  expanded: boolean;
  iconColor: string;
  textColor: string;
  chevronColor: string;
  labelStyle?: StyleProp<TextStyle>;
  testID: string;
  labelTestID?: string;
  leadingAccessory?: React.ReactNode;
  iconSize?: number;
  chevronSize?: number;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.sideSlot}>
        {leadingAccessory}
      </View>
      <View style={styles.centerSlot}>
        <View style={styles.titleGroup} testID={`${testID}-title-group`}>
          <Feather name={icon} size={iconSize} color={iconColor} />
          <Text
            numberOfLines={1}
            style={[styles.label, labelStyle, { color: textColor }]}
            testID={labelTestID}
          >
            {label}
          </Text>
        </View>
      </View>
      <View style={styles.sideSlot}>
        <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={chevronSize} color={chevronColor} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { width: '100%', flexDirection: 'row', alignItems: 'center' },
  sideSlot: { width: 16, alignItems: 'center', justifyContent: 'center' },
  centerSlot: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center' },
  titleGroup: { maxWidth: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  label: { minWidth: 0, flexShrink: 1 },
});
