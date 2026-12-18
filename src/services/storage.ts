import { isRunningInExpoGo } from 'expo';
import * as SQLite from 'expo-sqlite';
import { Directory, File, FileMode, Paths } from 'expo-file-system';
import { recoverLegacyPhotos } from './legacyPhotos';
import type { Data } from '../domain/model';
import { loadRecords, saveRecords } from './records';

let connection: SQLite.SQLiteDatabase | undefined;
function database() {
  // Fast Refresh can replace this module while the provider retains its state.
  // Reopen the connection on the first subsequent write as well as on load.
  // Offline previews and Expo Go snapshots have no SQLite inspector. Skip registering our database with it.
  return (connection ??= SQLite.openDatabaseSync('flow.db', {
    useNewConnection:
      isRunningInExpoGo() || (__DEV__ && process.env.EXPO_PUBLIC_EMBED_PREVIEW === '1'),
  }));
}
export function load() {
  const data = loadRecords(database());
  if (!data.photos.length) return data;
  // Loading is synchronous. Only surviving legacy picker files need a one-time copy.
  return recoverLegacyPhotos<File>(
    data,
    {
      cached: (name) => new File(Paths.cache, 'ImagePicker', name),
      header(source) {
        const handle = source.open(FileMode.ReadOnly);
        try {
          return handle.readBytesSync(8);
        } finally {
          handle.close();
        }
      },
      destination(name) {
        const folder = new Directory(Paths.document, 'scenes');
        folder.create({ intermediates: true, idempotent: true });
        return new File(folder, name);
      },
      copy: (source, target) => source.copySync(target, { overwrite: false }),
    },
    save,
  );
}
export function save(next: Data, prev?: Data) {
  saveRecords(database(), next, prev);
}
