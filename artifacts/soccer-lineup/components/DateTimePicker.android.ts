import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';

export type NativePickerMode = 'date' | 'time';

export function openNativeDateTimePicker(options: {
  value: Date;
  mode: NativePickerMode;
  onSelect: (value: Date) => void;
}) {
  DateTimePickerAndroid.open({
    value: options.value,
    mode: options.mode,
    display: options.mode === 'date' ? 'calendar' : 'clock',
    is24Hour: false,
    onChange: (event, value) => {
      if (event.type === 'set' && value) options.onSelect(value);
    },
  });
}
