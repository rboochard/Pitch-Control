type SubmenuColors = {
  background: string;
  foreground: string;
  primary: string;
  primaryForeground: string;
  primarySoft: string;
  border: string;
};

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
