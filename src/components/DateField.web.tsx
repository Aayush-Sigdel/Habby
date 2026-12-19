import type { CSSProperties } from 'react';
import { pad } from '@/domain/dates';
import { edge, ink, white } from './ui';

// Match the size of the Android date and time controls in the browser harness.
const picker: CSSProperties = {
  boxSizing: 'border-box',
  minHeight: 48,
  minWidth: 0,
  padding: '0 16px',
  font: '14px Nunito_800ExtraBold, system-ui, sans-serif',
  color: ink,
  backgroundColor: white,
  border: '1px solid ' + edge,
  borderRadius: 24,
};

export function TimeField({
  minutes,
  onChange,
}: {
  minutes: number;
  onChange: (n: number) => void;
}) {
  return (
    <input
      aria-label="Reminder time"
      type="time"
      style={picker}
      value={pad(Math.floor(minutes / 60)) + ':' + pad(minutes % 60)}
      onChange={(e) => {
        const [h, m] = e.target.value.split(':').map(Number);
        if (Number.isFinite(m)) onChange(h * 60 + m);
      }}
    />
  );
}
export function DateField({ date, onChange }: { date: string; onChange: (day: string) => void }) {
  return (
    <input
      aria-label="Due date"
      type="date"
      style={picker}
      value={date}
      onChange={(e) => {
        if (e.target.value) onChange(e.target.value);
      }}
    />
  );
}
