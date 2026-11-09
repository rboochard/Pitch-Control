type SubmenuColors = {
  background: string;
  card: string;
  foreground: string;
  primary: string;
  primaryForeground: string;
  primarySoft: string;
  secondary: string;
  border: string;
  mutedForeground: string;
};

export function submenuTogglePalette(colors: SubmenuColors, expanded: boolean) {
  return {
    backgroundColor: expanded ? colors.secondary : colors.card,
    borderColor: expanded ? colors.primary : colors.border,
    iconColor: expanded ? colors.primary : colors.mutedForeground,
    textColor: colors.foreground,
    chevronColor: colors.mutedForeground,
  };
}

/** More distinct surface for a disclosure nested inside an expanded card. */
export function nestedSubmenuTogglePalette(colors: SubmenuColors, expanded: boolean) {
  return {
    backgroundColor: expanded ? colors.primarySoft : colors.secondary,
    borderColor: expanded ? colors.primary : colors.border,
    iconColor: expanded ? colors.primary : colors.mutedForeground,
    textColor: colors.foreground,
    chevronColor: colors.mutedForeground,
  };
}

export function submenuChoicePalette(colors: SubmenuColors, selected: boolean) {
  return selected
    ? {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
        textColor: colors.primaryForeground,
      }
    : {
        backgroundColor: colors.background,
        borderColor: colors.primarySoft,
        textColor: colors.foreground,
      };
}

export function selectableCardPalette(colors: SubmenuColors, selected: boolean) {
  return {
    backgroundColor: selected ? colors.primarySoft : colors.background,
    borderColor: selected ? colors.primary : colors.border,
    textColor: colors.foreground,
  };
}

/** Modal chooser option with the Match event-button surface and selected outline. */
export function eventMenuChoicePalette(colors: SubmenuColors, selected: boolean) {
  return {
    backgroundColor: selected ? colors.primarySoft : colors.secondary,
    borderColor: selected ? colors.primary : colors.border,
    textColor: colors.foreground,
  };
}
