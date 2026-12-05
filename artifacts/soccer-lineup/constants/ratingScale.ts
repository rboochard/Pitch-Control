/** Shared rating colors, independent of the light/dark app theme. */
export const ratingScale = {
  stops: [0, 33, 66, 100] as const,
  colors: ['#b83232', '#bc5714', '#b59a13', '#178d46'] as const,
  text: '#ffffff',
  badgeText: '#000000',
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

/** Lightens compact roster rating fills so one dark text color stays readable. */
export function getRatingBadgeColor(value: number): string {
  const color = getRatingColor(value);
  const lightness = 0.2;
  const channels = [1, 3, 5].map((offset) => {
    const channel = parseInt(color.slice(offset, offset + 2), 16);
    return Math.round(channel + (255 - channel) * lightness).toString(16).padStart(2, '0');
  });
  return `#${channels.join('')}`;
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

/** Moderately subdued score fills for the roster's dense dark-mode badges. */
export function getRosterDarkRatingColor(value: number): string {
  const color = getRatingColor(value);
  const brightness = 0.68;
  const channels = [1, 3, 5].map((offset) => {
    const channel = parseInt(color.slice(offset, offset + 2), 16);
    return Math.round(channel * brightness).toString(16).padStart(2, '0');
  });
  return `#${channels.join('')}`;
}
