import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Clock, CalendarDays } from '@/components/icons';
import { asDate, atTime, dateKey, fmtTime, formatDay } from '@/domain/dates';
import { Chip } from './ui';
export function TimeField({
  minutes,
  onChange,
}: {
  minutes: number;
  onChange: (n: number) => void;
}) {
  return (
    <Chip
      icon={Clock}
      selected={false}
      label={fmtTime(minutes)}
      onPress={() =>
        DateTimePickerAndroid.open({
          value: atTime(dateKey(), minutes),
          mode: 'time',
          onValueChange: (_, d) => {
            onChange(d.getHours() * 60 + d.getMinutes());
          },
        })
      }
    />
  );
}
export function DateField({ date, onChange }: { date: string; onChange: (day: string) => void }) {
  return (
    <Chip
      icon={CalendarDays}
      selected={false}
      label={formatDay(date, { month: 'short', day: 'numeric', year: 'numeric' })}
      onPress={() =>
        DateTimePickerAndroid.open({
          value: asDate(date),
          mode: 'date',
          onValueChange: (_, d) => {
            onChange(dateKey(d));
          },
        })
      }
    />
  );
}
