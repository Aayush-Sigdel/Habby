import type { DocumentPickerAsset } from 'expo-document-picker';
import type { FileHandle } from 'expo-file-system';
import { importData, sizeLimit } from '../domain/migration';

type Reader = Pick<FileHandle, 'size' | 'offset' | 'readBytes' | 'close'>;

export async function readBackupFile(
  asset: Pick<DocumentPickerAsset, 'uri' | 'size'>,
  open: (uri: string) => Reader,
) {
  if (!/^(?:content:\/\/|file:\/\/\/)/.test(asset.uri) || (asset.size ?? 0) > sizeLimit)
    throw new Error('Invalid backup document');

  // Android can report no picker size, and File.size can scan a whole provider stream.
  // SDK 58 reads a read-only descriptor for both SAF and other content providers.
  // A pipe without a seekable length cannot be read safely through this API.
  const handle = open(asset.uri);
  let bytes: Uint8Array<ArrayBuffer>;
  try {
    const size = handle.size;
    if (
      size === null ||
      !Number.isSafeInteger(size) ||
      size <= 0 ||
      size > sizeLimit ||
      handle.offset !== 0 ||
      (asset.size !== undefined && asset.size > 0 && asset.size !== size)
    )
      throw new Error('Invalid backup size');

    // Probe one byte beyond the expected end and reject a file that changed during the read.
    bytes = await handle.readBytes(size + 1);
    if (bytes.byteLength !== size || handle.offset !== size || handle.size !== size)
      throw new Error('Incomplete or changed backup');
  } finally {
    handle.close();
  }

  const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  return importData(text);
}
