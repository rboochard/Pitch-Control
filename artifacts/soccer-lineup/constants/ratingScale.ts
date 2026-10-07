/** Shared rating colors, independent of the light/dark app theme. */
export const ratingScale = {
  stops: [0, 33, 66, 100] as const,
  colors: ['#b83232', '#bc5714', '#b59a13', '#178d46'] as const,
  text: '#ffffff',
  outline: '#000000',
};

export function getRatingColor(value: number): string {
  const score = Math.max(0, Math.min(100, value));
  const segment = score <= 33 ? 0 : score <= 66 ? 1 : 2;
  const start = ratingScale.stops[segment];
  const end = ratingScale.stops[segment + 1];
  const fraction = (score - start) / (end - start);
  const from = ratingScale.colors[segment];
  const to = ratingScale.colors[segment + 1];
  const channels = [1, 3, 5].map((offset) => {
    const a = parseInt(from.slice(offset, offset + 2), 16);
    const b = parseInt(to.slice(offset, offset + 2), 16);
    return Math.round(a + (b - a) * fraction).toString(16).padStart(2, '0');
  });
  return `#${channels.join('')}`;
}

/** Picks whichever of black or white has stronger contrast on a rating color. */
export function getRatingTextColor(value: number): string {
  const color = getRatingColor(value);
  const channels = [1, 3, 5].map((offset) => parseInt(color.slice(offset, offset + 2), 16) / 255);
  const linear = channels.map((channel) => channel <= 0.04045
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4);
  const luminance = 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  const whiteContrast = 1.05 / (luminance + 0.05);
  const blackContrast = (luminance + 0.05) / 0.05;
  return blackContrast >= whiteContrast ? '#000000' : '#ffffff';
}

/** A muted, lower-contrast version of the score color for wide rating bars. */
export function getRatingTrackColor(value: number): string {
  const color = getRatingColor(value);
  const brightness = 0.48;
  const channels = [1, 3, 5].map((offset) => {
    const channel = parseInt(color.slice(offset, offset + 2), 16);
    return Math.round(channel * brightness).toString(16).padStart(2, '0');
  });
  return `#${channels.join('')}`;
}
