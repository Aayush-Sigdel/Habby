import test from 'node:test';
import assert from 'node:assert/strict';
import { readBackupFile } from '../src/services/backupReader';
import { exportData, sizeLimit } from '../src/domain/migration';
import { initialData } from '../src/domain/model';

const uri =
  'content://com.android.externalstorage.documents/document/primary%3ADownload%2FFlow.json';
const data = initialData();
data.lists.push({
  id: 'note',
  type: 'note',
  title: 'Café 🌱',
  text: 'A real replacement character � and a newline\n',
  items: [],
  pinned: false,
});
const backup = new TextEncoder().encode(exportData(data));

function reader(bytes = backup) {
  return {
    size: bytes.length as number | null,
    offset: 0,
    reads: [] as number[],
    closed: false,
    async readBytes(length: number) {
      this.reads.push(length);
      const chunk = bytes.slice(this.offset, this.offset + length);
      this.offset += chunk.length;
      return chunk;
    },
    close() {
      this.closed = true;
    },
  };
}

test('read a local file or Android provider directly, including unknown picker sizes', async () => {
  for (const asset of [
    { uri },
    { uri: 'content://provider/some-id', size: 0 },
    { uri: 'file:///cache/backup.json', size: backup.length },
  ]) {
    const handle = reader();
    const result = await readBackupFile(asset, (value) => {
      assert.equal(value, asset.uri);
      return handle;
    });
    assert.deepEqual(result, data);
    assert.deepEqual(handle.reads, [backup.length + 1]);
    assert.equal(handle.closed, true);
  }
});

test('reject invalid UTF-8 inside otherwise valid note text without replacing it', async () => {
  for (const bad of [[0xff], [0xc0, 0x80], [0xed, 0xa0, 0x80], [0xf4, 0x90, 0x80, 0x80], [0x80]]) {
    const bytes = backup.slice();
    const start = Buffer.from(bytes).indexOf('A real');
    bytes.set(bad, start);
    assert.doesNotThrow(() => JSON.parse(new TextDecoder().decode(bytes)));
    const handle = reader(bytes);
    await assert.rejects(readBackupFile({ uri }, () => handle));
    assert.equal(handle.closed, true);
  }
});

test('oversized picker metadata rejects before opening, and the descriptor gates actual reads', async () => {
  let opened = false;
  const open = () => {
    opened = true;
    return reader();
  };
  await assert.rejects(readBackupFile({ uri, size: sizeLimit + 1 }, open));
  await assert.rejects(readBackupFile({ uri: 'https://example.org/backup' }, open));
  assert.equal(opened, false);
  for (const size of [0, null, -1, 1.5, sizeLimit + 1, Number.NaN]) {
    const handle = reader();
    handle.size = size;
    await assert.rejects(readBackupFile({ uri }, () => handle));
    assert.deepEqual(handle.reads, []);
    assert.equal(handle.closed, true);
  }
});

test('reject a changing, incomplete or unreadable backup and always close its handle', async () => {
  for (const delta of [-1, 1]) {
    const handle = reader();
    handle.size = backup.length + delta;
    await assert.rejects(readBackupFile({ uri }, () => handle));
    assert.deepEqual(handle.reads, [backup.length + delta + 1]);
    assert.equal(handle.closed, true);
  }
  const handle = reader();
  handle.readBytes = async () => {
    throw Error('provider disconnected');
  };
  await assert.rejects(
    readBackupFile({ uri }, () => handle),
    /disconnected/,
  );
  assert.equal(handle.closed, true);
  const invalid = reader(new TextEncoder().encode('{"format":"flow-data"}'));
  await assert.rejects(readBackupFile({ uri }, () => invalid));
  assert.equal(invalid.closed, true);
});
