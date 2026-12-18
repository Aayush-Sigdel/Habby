// Expo Go inspection only. The Android build uses DateField.tsx.
import DateTimePicker from '@react-native-community/datetimepicker';
import { asDate, atTime, dateKey } from '@/domain/dates';
export function TimeField({
  minutes,
  onChange,
}: {
  minutes: number;
  onChange: (n: number) => void;
}) {
  return (
    <DateTimePicker
      mode="time"
      display="compact"
      value={atTime(dateKey(), minutes)}
      onValueChange={(_, d) => onChange(d.getHours() * 60 + d.getMinutes())}
    />
  );
}
export function DateField({ date, onChange }: { date: string; onChange: (day: string) => void }) {
  return (
    <DateTimePicker
      mode="date"
      display="compact"
      value={asDate(date)}
      onValueChange={(_, d) => onChange(dateKey(d))}
    />
  );
}
