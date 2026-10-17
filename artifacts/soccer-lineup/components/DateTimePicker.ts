export type NativePickerMode = 'date' | 'time';

// The browser keeps the editable text fields; the native picker is Android-only.
export function openNativeDateTimePicker(_options: {
  value: Date;
  mode: NativePickerMode;
  onSelect: (value: Date) => void;
}) {}
