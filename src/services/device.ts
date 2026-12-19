import { Alert } from 'react-native';
import { getDocumentAsync } from 'expo-document-picker';
import { Directory, File, FileMode, Paths } from 'expo-file-system';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { dateKey } from '@/domain/dates';
import { draftTimes, type EventPlan } from '@/domain/drafts';
import { exportData } from '@/domain/migration';
import { readBackupFile } from './backupReader';
import { privatePhotoName, photoLimit } from './legacyPhotos';
import { uid, type Data, type Photo } from '@/domain/model';

// Only the picker’s own cache copy can be discarded. Never delete a provider URI or original.
function discardPickerCopy(file: File) {
  try {
    if (!file.uri.startsWith('file://')) return;
    const cached = new File(Paths.cache, 'ImagePicker', file.name);
    if (file.uri === cached.uri && cached.exists) cached.delete();
  } catch {
    // Android may have reclaimed the cache while the picker was open.
  }
}

export async function writeBackup(data: Data) {
  let raw: string;
  try {
    raw = exportData(data);
  } catch {
    Alert.alert('Could not save backup', 'Check your entries and keep the backup within 10 MB.');
    return;
  }

  try {
    const folder = await Directory.pickDirectoryAsync();
    const backup = folder.createFile('Flow-' + dateKey() + '.json', 'application/json');
    await backup.write(raw);
    Alert.alert(
      'Backup saved',
      'Keep this file private. Anyone with access to it can read your entries.',
    );
  } catch (error) {
    // Directory selection rejects on cancellation, unlike the document and image pickers.
    if (error && typeof error === 'object' && 'code' in error) {
      if (error.code === 'ERR_PICKER_CANCELLED' || error.code === 'ERR_FILE_PICKING_CANCELLED')
        return;
    }
    Alert.alert('Could not save backup', 'Choose a writable folder with enough free space.');
  }
}

// Settings confirms replacement only after the complete backup passes validation.
export async function readBackup(): Promise<Data | undefined> {
  try {
    const result = await getDocumentAsync({
      type: ['application/json', 'text/plain', 'application/octet-stream'],
      copyToCacheDirectory: false,
    });
    if (result.canceled) return;
    return await readBackupFile(result.assets[0], (uri) => new File(uri).open(FileMode.ReadOnly));
  } catch {
    Alert.alert(
      'Could not read backup',
      'Choose a valid Flow JSON backup up to 10 MB. If needed, save a copy on your phone first. Your data is unchanged.',
    );
  }
}

const photoDirectory = () => new Directory(Paths.document, 'scenes');

export async function pickPhoto(): Promise<Photo | undefined> {
  try {
    const result = await launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.82,
      allowsMultipleSelection: false,
    });
    if (result.canceled) return;
    const asset = result.assets[0];
    const source = new File(asset.uri);
    try {
      const pixels = asset.width * asset.height;
      const bytes = source.size;
      if (
        !(pixels > 0 && pixels <= 50_000_000) ||
        !(bytes > 0 && bytes <= photoLimit) ||
        (asset.fileSize ?? 0) > photoLimit
      ) {
        throw new Error('Invalid photo size');
      }

      const folder = photoDirectory();
      folder.create({ intermediates: true, idempotent: true });
      const id = 'photo-' + uid();
      const copy = new File(folder, id + (asset.mimeType === 'image/png' ? '.png' : '.jpg'));
      if (copy.exists) throw new Error('Photo already exists');
      try {
        await source.copy(copy);
      } catch (error) {
        if (copy.exists) copy.delete();
        throw error;
      }
      return { id, uri: copy.uri };
    } finally {
      discardPickerCopy(source);
    }
  } catch {
    Alert.alert('Could not import photo', 'Try a smaller JPEG or PNG.');
  }
}

export async function removePhoto(photo: Photo) {
  const name = privatePhotoName(photo);
  if (!name) return;
  const file = new File(photoDirectory(), name);
  if (file.uri === photo.uri && file.exists) file.delete();
}

export async function clearPhotos() {
  const folder = photoDirectory();
  if (folder.exists) folder.delete();
}

export async function calendarDraft(title: string, plan: EventPlan = {}) {
  if (!title.trim()) return;
  try {
    // SDK 58 exposes the permission-free system sheet here. CalendarNext needs a
    // calendar instance and is unavailable in Expo Go. The user chooses whether to save.
    const { createEventInCalendarAsync } = await import('expo-calendar/legacy');
    await createEventInCalendarAsync(
      { title: title.trim(), ...draftTimes(plan) },
      { startNewActivityTask: false },
    );
  } catch {
    Alert.alert('Calendar unavailable', 'Install or enable a calendar app to create an event.');
  }
}
