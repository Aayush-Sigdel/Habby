import type { Data } from '../domain/model';

// iPhone Expo Go, web layout QA and other non-Android runtimes.
export const widgetsAvailable: boolean = false;
export async function requestWidget(): Promise<boolean> {
  return false;
}

export async function publishWidget(_data: Data, _today: string): Promise<void> {}
export async function clearWidget(): Promise<void> {}
