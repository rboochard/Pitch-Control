export type AppDateFormat = 'MDY' | 'DMY';

export const DATE_FORMAT_OPTIONS: { id: AppDateFormat; label: string; example: string }[] = [
  { id: 'MDY', label: 'MM/DD/YYYY', example: '10/09/2026' },
  { id: 'DMY', label: 'DD/MM/YYYY', example: '09/10/2026' },
];

export function normalizeDateFormat(value: unknown): AppDateFormat {
  return value === 'DMY' ? 'DMY' : 'MDY';
}

export function formatIsoDate(value: string, format: AppDateFormat): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return '';
  const [, year, month, day] = match;
  return format === 'DMY' ? `${day}/${month}/${year}` : `${month}/${day}/${year}`;
}

export function parseDisplayDate(value: string, format: AppDateFormat): string | null {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value.trim());
  if (!match) return null;
  const [first, second, year] = match.slice(1).map(Number);
  const month = format === 'DMY' ? second : first;
  const day = format === 'DMY' ? first : second;
  const parsed = new Date(year, month - 1, day);
  if (parsed.getFullYear() !== year || parsed.getMonth() !== month - 1 || parsed.getDate() !== day) return null;
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function formatDateTime(value: string, format: AppDateFormat): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return 'Time unavailable';
  const date = format === 'DMY'
    ? `${String(parsed.getDate()).padStart(2, '0')}/${String(parsed.getMonth() + 1).padStart(2, '0')}/${parsed.getFullYear()}`
    : `${String(parsed.getMonth() + 1).padStart(2, '0')}/${String(parsed.getDate()).padStart(2, '0')}/${parsed.getFullYear()}`;
  return `${date} · ${parsed.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`;
}
