export type NativePickerMode = 'date' | 'time';

function localDate(value: Date): string {
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}

// Use the browser's native date/time chooser in the web preview.
export function openNativeDateTimePicker(options: {
  value: Date;
  mode: NativePickerMode;
  onSelect: (value: Date) => void;
}) {
  if (typeof document === 'undefined') return;
  const input = document.createElement('input');
  input.type = options.mode;
  input.value = options.mode === 'date'
    ? localDate(options.value)
    : `${String(options.value.getHours()).padStart(2, '0')}:${String(options.value.getMinutes()).padStart(2, '0')}`;
  input.step = '60';
  input.setAttribute('aria-label', `Choose ${options.mode}`);
  Object.assign(input.style, {
    position: 'fixed',
    left: '50%',
    top: '50%',
    width: '2px',
    height: '2px',
    opacity: '0',
    zIndex: '999999',
  });
  document.body.appendChild(input);
  let cleanupTimer: ReturnType<typeof setTimeout> | undefined;
  const cleanup = () => {
    if (cleanupTimer) clearTimeout(cleanupTimer);
    input.remove();
  };
  input.addEventListener('change', () => {
    if (!input.value) return;
    if (options.mode === 'date') {
      const selected = new Date(`${input.value}T12:00:00`);
      if (!Number.isNaN(selected.getTime())) options.onSelect(selected);
    } else {
      const [hours, minutes] = input.value.split(':').map(Number);
      const selected = new Date(options.value);
      selected.setHours(hours, minutes, 0, 0);
      options.onSelect(selected);
    }
    cleanup();
  }, { once: true });
  input.addEventListener('cancel', cleanup, { once: true });
  input.addEventListener('blur', () => {
    cleanupTimer = setTimeout(cleanup, 200);
  }, { once: true });
  try {
    if (typeof input.showPicker === 'function') input.showPicker();
    else input.click();
  } catch {
    input.click();
  }
}
