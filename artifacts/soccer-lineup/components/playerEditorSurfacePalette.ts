type PlayerEditorSurfaceColors = {
  card: string;
  secondary: string;
  primarySoft: string;
  primary: string;
  foreground: string;
  border: string;
  mutedForeground: string;
};

type SurfaceDepth = 1 | 2 | 3;

function parseHexColor(value: string): [number, number, number] | null {
  const match = value.match(/^#?([0-9a-f]{6})$/i);
  if (!match) return null;
  const hex = match[1];
  return [
    Number.parseInt(hex.slice(0, 2), 16),
    Number.parseInt(hex.slice(2, 4), 16),
    Number.parseInt(hex.slice(4, 6), 16),
  ];
}

function mixColors(from: string, to: string, amount: number): string {
  const start = parseHexColor(from);
  const end = parseHexColor(to);
  if (!start || !end) return from;
  const channel = (index: number) =>
    Math.round(start[index] + (end[index] - start[index]) * amount)
      .toString(16)
      .padStart(2, '0');
  return `#${channel(0)}${channel(1)}${channel(2)}`;
}

function luminance(color: string): number {
  const channels = parseHexColor(color);
  if (!channels) return 0;
  const [red, green, blue] = channels.map((value) => {
    const normalized = value / 255;
    return normalized <= 0.04045
      ? normalized / 12.92
      : ((normalized + 0.055) / 1.055) ** 2.4;
  });
  return red * 0.2126 + green * 0.7152 + blue * 0.0722;
}

/** Background tiers for disclosure depth inside Player Details. */
export function playerEditorSurfaceColor(
  colors: PlayerEditorSurfaceColors,
  depth: SurfaceDepth,
): string {
  const isDarkSurface = luminance(colors.primarySoft) > luminance(colors.card);
  if (isDarkSurface) {
    if (depth === 1) return mixColors(colors.card, colors.secondary, 0.62);
    if (depth === 2) return mixColors(colors.secondary, colors.primarySoft, 0.55);
    return mixColors(colors.primarySoft, colors.primary, 0.08);
  }

  if (depth === 1) return mixColors(colors.card, colors.secondary, 0.42);
  if (depth === 2) return mixColors(colors.secondary, colors.primarySoft, 0.45);
  return mixColors(colors.primarySoft, colors.primary, 0.09);
}

/** Depth controls the surface; expansion only adds a clear selected outline. */
export function playerEditorDisclosurePalette(
  colors: PlayerEditorSurfaceColors,
  depth: SurfaceDepth,
  expanded: boolean,
) {
  return {
    backgroundColor: playerEditorSurfaceColor(colors, depth),
    borderColor: expanded ? colors.primary : colors.border,
    chevronColor: expanded ? colors.primary : colors.mutedForeground,
    textColor: colors.foreground,
  };
}
