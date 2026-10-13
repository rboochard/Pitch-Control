type SubmenuColors = {
  background: string;
  foreground: string;
  primary: string;
  primaryForeground: string;
  primarySoft: string;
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
