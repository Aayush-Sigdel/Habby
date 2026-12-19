import test from 'node:test';
import assert from 'node:assert/strict';
import { migrate, exportData } from '../src/domain/migration';
import { initialData, type Photo } from '../src/domain/model';
import { photoLimit, privatePhotoName, recoverLegacyPhotos } from '../src/services/legacyPhotos';

const root = 'file:///data/user/0/com.arnapurnalabs.flow/';
const picker = root + 'cache/ImagePicker/';
const scenes = root + 'files/scenes/';
const jpg = '0b08cc6f-5429-4da3-9c57-414b9af67012.jpeg';
const png = '6da0763f-2970-44f0-92d7-8a5c69eeabcd.png';
const jpegHeader = Uint8Array.of(255, 216, 255, 224, 0, 16, 74, 70);
const pngHeader = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);

function legacy() {
  return migrate({
    customBackgrounds: [
      { id: 'custom_123', source: { uri: picker + jpg } },
      { id: 'custom_456', source: { uri: picker + png } },
    ],
    selectedBackground: { id: 'custom_456' },
  });
}

function sandbox() {
  const disk = new Map<string, number>([
    [picker + jpg, 1600],
    [picker + png, 2400],
  ]);
  const inspected: string[] = [];
  const deleted: string[] = [];
  function file(uri: string) {
    return {
      uri,
      get exists() {
        return disk.has(uri);
      },
      get size() {
        return disk.get(uri) ?? 0;
      },
      delete() {
        deleted.push(uri);
        disk.delete(uri);
      },
    };
  }
  const files = {
    cached: (name: string) => file(picker + name),
    destination: (name: string) => file(scenes + name),
    header(source: ReturnType<typeof file>) {
      inspected.push(source.uri);
      return source.uri.endsWith('.png') ? pngHeader : jpegHeader;
    },
    copy(source: ReturnType<typeof file>, target: ReturnType<typeof file>) {
      disk.set(target.uri, source.size);
    },
  };
  return { files, disk, deleted, inspected };
}

test('promote picker photos once and discard only the private cache files after commit', () => {
  const data = legacy();
  const { files, disk, deleted, inspected } = sandbox();
  const original = 'file:///sdcard/DCIM/' + jpg;
  disk.set(original, 1600);
  let writes = 0;
  const next = recoverLegacyPhotos(data, files, (updated, old) => {
    writes++;
    assert.deepEqual(deleted, []);
    assert.equal(disk.size, 5);
    assert.equal(old, data);
    assert.deepEqual(
      updated.photos.map((p) => p.uri),
      [scenes + 'custom_123.jpg', scenes + 'custom_456.png'],
    );
    assert.equal(updated.prefs, data.prefs);
  });
  assert.equal(writes, 1);
  assert.equal(next.prefs.scene, 'custom_456');
  assert.equal(next.photos[1].id, next.prefs.scene);
  assert.equal(data.photos[0].uri, picker + jpg);
  assert.equal(disk.size, 3);
  assert.equal(disk.get(original), 1600);
  assert.deepEqual(deleted, [picker + jpg, picker + png]);
  assert.equal(exportData(next).includes('file:///'), false);
  assert.equal(
    recoverLegacyPhotos(next, files, () => writes++),
    next,
  );
  assert.equal(writes, 1);
  assert.deepEqual(inspected, [picker + jpg, picker + png]);
});

test('never follow arbitrary paths, encoded traversal, other app caches or non-picker names', () => {
  const { files, inspected, disk, deleted } = sandbox();
  const data = initialData();
  const candidates = [
    'file:///sdcard/ImagePicker/' + jpg,
    'file:///data/user/0/another.app/cache/ImagePicker/' + jpg,
    picker + '../ImagePicker/' + jpg,
    picker + '%2e%2e/' + jpg,
    picker + 'nested/' + jpg,
    picker + 'not-a-picker.jpg',
    picker + jpg + '?extra',
    'content://provider/' + jpg,
  ];
  data.photos = candidates.map((uri, i): Photo => ({ id: 'custom_' + i, uri }));
  data.photos.push(
    { id: 'photo-owned', uri: picker + jpg },
    { id: 'custom_../bad', uri: picker + png },
  );
  let writes = 0;
  assert.equal(
    recoverLegacyPhotos(data, files, () => writes++),
    data,
  );
  assert.equal(writes, 0);
  assert.deepEqual(inspected, []);
  assert.deepEqual(deleted, []);
  assert.equal(disk.size, 2);
});

test('missing, oversized and invalid files keep the old references', () => {
  for (const cause of ['missing', 'oversized', 'wrong signature', 'unreadable']) {
    const { files, disk, deleted } = sandbox();
    const data = legacy();
    disk.delete(picker + png);
    if (cause === 'missing') disk.delete(picker + jpg);
    if (cause === 'oversized') disk.set(picker + jpg, photoLimit + 1);
    if (cause === 'wrong signature') files.header = () => pngHeader;
    if (cause === 'unreadable')
      files.header = () => {
        throw Error('permission denied');
      };
    const before = new Map(disk);
    let writes = 0;
    assert.equal(
      recoverLegacyPhotos(data, files, () => writes++),
      data,
    );
    assert.equal(writes, 0);
    assert.deepEqual(disk, before);
    assert.deepEqual(deleted, []);
  }
});

test('a partial copy never replaces a cache path or prevents another photo from surviving', () => {
  for (const throws of [false, true]) {
    const { files, disk, deleted } = sandbox();
    const data = legacy();
    const copy = files.copy;
    files.copy = (source, target) => {
      if (source.uri === picker + jpg) {
        disk.set(target.uri, 5);
        if (throws) throw Error('disk full');
        return;
      }
      copy(source, target);
    };
    const next = recoverLegacyPhotos(data, files, () => {});
    assert.deepEqual(deleted, [scenes + 'custom_123.jpg', picker + png]);
    assert.equal(next.photos[0], data.photos[0]);
    assert.equal(next.photos[1].uri, scenes + 'custom_456.png');
    assert.equal(disk.get(picker + jpg), 1600);
  }
});

test('keep a shared picker file until its last reference is successfully promoted', () => {
  const { files, disk, deleted } = sandbox();
  const data = legacy();
  data.photos[1].uri = picker + jpg;
  const copy = files.copy;
  files.copy = (source, target) => {
    if (target.uri === scenes + 'custom_456.jpg') throw Error('disk full');
    copy(source, target);
  };
  const partial = recoverLegacyPhotos(data, files, () => {});
  assert.equal(partial.photos[0].uri, scenes + 'custom_123.jpg');
  assert.equal(partial.photos[1].uri, picker + jpg);
  assert.deepEqual(deleted, []);

  files.copy = copy;
  const complete = recoverLegacyPhotos(partial, files, () => {});
  assert.equal(complete.photos[1].uri, scenes + 'custom_456.jpg');
  assert.deepEqual(deleted, [picker + jpg]);
  assert.equal(disk.get(picker + png), 2400);
});

test('a changed cache file or failed cleanup cannot undo the committed migration', () => {
  const { files, disk, deleted } = sandbox();
  const data = legacy();
  const cached = files.cached;
  let attempts = 0;
  files.cached = (name) => {
    const source = cached(name);
    source.delete = () => {
      attempts++;
      throw Error('cache unavailable');
    };
    return source;
  };
  const next = recoverLegacyPhotos(data, files, () => {
    disk.set(picker + jpg, 2000);
  });
  assert.equal(attempts, 1);
  assert.deepEqual(deleted, []);
  assert.equal(disk.get(next.photos[0].uri), 1600);
  assert.equal(disk.get(next.photos[1].uri), 2400);
  assert.equal(next.photos[1].uri, scenes + 'custom_456.png');
});

test('a failed SQLite update returns the original state and cleans up only newly created copies', () => {
  const { files, disk, deleted } = sandbox();
  const data = legacy();
  const before = new Map(disk);
  const next = recoverLegacyPhotos(data, files, () => {
    throw Error('SQLite full');
  });
  assert.equal(next, data);
  assert.deepEqual(disk, before);
  assert.deepEqual(deleted, [scenes + 'custom_123.jpg', scenes + 'custom_456.png']);
  assert.notEqual(
    recoverLegacyPhotos(next, files, () => {}),
    data,
  );
});

test('an interrupted copy cannot block a retry or overwrite an existing private file', () => {
  const { files, disk, deleted } = sandbox();
  const data = legacy();
  disk.set(scenes + 'custom_123.jpg', 99);
  const next = recoverLegacyPhotos(data, files, () => {});
  const recovered = next.photos[0];
  assert.equal(recovered.id, 'custom_123');
  assert.equal(disk.get(scenes + 'custom_123.jpg'), 99);
  assert.equal(disk.get(recovered.uri), 1600);
  assert.deepEqual(deleted, [picker + jpg, picker + png]);
  const name = privatePhotoName(recovered);
  assert.ok(name);
  assert.equal(scenes + name, recovered.uri);
  assert.equal(privatePhotoName(next.photos[1]), 'custom_456.png');
  assert.equal(privatePhotoName(data.photos[0]), undefined);
});

test('photo removal accepts only generated names belonging to the given ID', () => {
  const id = 'photo-abc';
  assert.equal(privatePhotoName({ id, uri: scenes + 'photo-abc.jpg' }), 'photo-abc.jpg');
  for (const name of [
    'photo-other.jpg',
    'photo-abc-extra.jpg',
    'photo-abc.jpg?x',
    'photo-abc%2F.jpg',
    'photo-abc.db',
  ]) {
    assert.equal(privatePhotoName({ id, uri: scenes + name }), undefined);
  }
  assert.equal(privatePhotoName({ id: 'custom_123', uri: scenes + 'custom_1234.jpg' }), undefined);
});
