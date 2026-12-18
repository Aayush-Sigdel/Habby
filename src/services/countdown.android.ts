import { isRunningInExpoGo, requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import type { Session } from '../domain/model';

type Countdown = { sync(endMs: number, onBreak: boolean): Promise<void> };
const bridge =
  isRunningInExpoGo() || Number(Platform.Version) < 26
    ? null
    : requireOptionalNativeModule<Countdown>('FlowTimer');
export const hasCountdown = !!bridge;
let work = Promise.resolve();
let revision = 0;
export function showCountdown(session: Session | null, enabled: boolean) {
  if (!bridge) return Promise.resolve();
  const card = bridge;
  const request = ++revision;
  const end = enabled ? (session?.deadline ?? 0) : 0;
  work = work
    .catch(() => {})
    .then(async () => {
      if (request === revision) await card.sync(end, session?.phase === 'break');
    });
  return work;
}
