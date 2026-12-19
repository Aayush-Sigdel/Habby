// The browser layout harness has no access to native pickers or calendars.
import type { EventPlan } from '@/domain/drafts';
import type { Data, Photo } from '@/domain/model';

export async function writeBackup(_data: Data): Promise<void> {}
export async function readBackup(): Promise<Data | undefined> {
  return undefined;
}
export async function pickPhoto(): Promise<Photo | undefined> {
  return undefined;
}
export async function removePhoto(_photo: Photo): Promise<void> {}
export async function clearPhotos(): Promise<void> {}
export async function calendarDraft(_title: string, _plan?: EventPlan): Promise<void> {}
