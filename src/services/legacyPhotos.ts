import { uid, type Data, type Photo } from '../domain/model';

export const photoLimit = 25_000_000;
const legacyPhotoId = /^custom_\d{1,16}$/;
// The original Android picker cropped to JPEG or PNG and used UUID filenames.
const pickerName = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}\.(?:jpe?g|png)$/i;
const png = [137, 80, 78, 71, 13, 10, 26, 10];

// Only return a single generated filename. The caller also checks its exact private URI.
export function privatePhotoName(photo: Photo) {
  const name = photo.uri.slice(photo.uri.lastIndexOf('/') + 1);
  if (!name.startsWith(photo.id)) return;
  const suffix = name.slice(photo.id.length);
  if (legacyPhotoId.test(photo.id)) {
    if (/^(?:-[a-z0-9-]+)?\.(?:jpg|png)$/.test(suffix)) return name;
  } else if (/^photo-[a-z0-9_-]+$/i.test(photo.id) && /^\.(?:jpg|png)$/.test(suffix)) {
    return name;
  }
}

type PhotoFile = {
  readonly uri: string;
  readonly exists: boolean;
  readonly size: number;
  delete(): void;
};
type PhotoFiles<F extends PhotoFile> = {
  cached(name: string): F;
  header(source: F): Uint8Array;
  destination(name: string): F;
  copy(source: F, destination: F): void;
};

function discardCopy(copy: PhotoFile) {
  try {
    if (copy.exists) copy.delete();
  } catch {
    // A leftover private copy can be removed with Clear local data.
  }
}

export function recoverLegacyPhotos<F extends PhotoFile>(
  data: Data,
  files: PhotoFiles<F>,
  save: (next: Data, previous: Data) => void,
) {
  const copies: F[] = [];
  const sources = new Map<string, { file: F; size: number }>();
  const photos = data.photos.map((photo) => {
    if (!legacyPhotoId.test(photo.id)) return photo;
    const name = photo.uri.slice(photo.uri.lastIndexOf('/') + 1);
    if (!pickerName.test(name)) return photo;
    try {
      // Reconstruct the path from this installation's cache, including Expo Go scoping.
      // A stored path must match exactly before we inspect the file.
      const source = files.cached(name);
      if (source.uri !== photo.uri || !source.exists) return photo;
      const size = source.size;
      if (!(size > 8 && size <= photoLimit)) return photo;
      const header = files.header(source);
      const isPng = name.toLowerCase().endsWith('.png');
      const signature = isPng ? png : [255, 216, 255];
      if (!signature.every((b, i) => header[i] === b)) return photo;

      const extension = isPng ? '.png' : '.jpg';
      let copy = files.destination(photo.id + extension);
      // A process death between copy and commit can leave an unverified private file.
      // Never adopt, overwrite or remove that file on retry.
      if (copy.exists) copy = files.destination(photo.id + '-' + uid() + extension);
      if (copy.exists) return photo;
      try {
        files.copy(source, copy);
        if (!copy.exists || copy.size !== size) throw new Error('Incomplete photo copy');
      } catch {
        discardCopy(copy);
        return photo;
      }
      copies.push(copy);
      sources.set(photo.uri, { file: source, size });
      return { ...photo, uri: copy.uri };
    } catch {
      // A missing file or an unreadable cache must never block startup.
      return photo;
    }
  });
  if (!copies.length) return data;

  // Keep IDs and the selected scene intact. Only publish paths that SQLite committed.
  const next = { ...data, photos };
  try {
    save(next, data);
  } catch {
    for (const copy of copies) discardCopy(copy);
    return data;
  }

  // Two IDs may share a picker file and only one copy may have succeeded.
  // Remove only verified cache files no longer referenced by committed rows.
  for (const photo of photos) sources.delete(photo.uri);
  for (const [uri, { file, size }] of sources) {
    try {
      if (file.uri === uri && file.exists && file.size === size) file.delete();
    } catch {
      // Cache cleanup must never roll back a committed private copy.
    }
  }
  return next;
}
