// Layout/interaction testing only. The app ships exclusively on Android.
import { dataSchema, initialData, type Data } from '@/domain/model';
export function load() {
  const raw = localStorage.getItem('flow-qa');
  return raw ? dataSchema.parse(JSON.parse(raw)) : initialData();
}
export function save(next: Data) {
  localStorage.setItem('flow-qa', JSON.stringify(next));
}
