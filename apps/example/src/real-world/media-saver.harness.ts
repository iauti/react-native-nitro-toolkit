// @nitro-toolkit/media-saver: saves one item per format family and reads it back from Photos or
// MediaStore. Oracles: display size, duration and size from ffprobe / exiftool on the Mac. Saved
// items stay in the library (a delete asks the user); their ids are in the report.
import { getPermissionsAsync, requestPermissionsAsync } from 'expo-media-library';
import { Platform } from 'react-native';
import { afterAll, describe, it } from 'react-native-harness';
import { MediaMeta, type LibraryAssetInfo } from '@nitro-toolkit/media-meta';
import { MediaSaver } from '@nitro-toolkit/media-saver';

import { checkOutcome, corpusFile, messageOf, Report, requireManifest, timed } from './corpus';

const report = new Report('media-saver');
afterAll(() => report.save());

const CODE = /\[media-saver\/([a-z-]+)\]/;
const KIND = { images: 'image', videos: 'video', audio: 'audio', downloads: undefined } as const;

/** MediaStore and Photos can index a new item a moment after the save resolves. */
async function readBack(id: string): Promise<LibraryAssetInfo | undefined | Error> {
  const deadline = Date.now() + 5000;
  for (;;) {
    const row = await MediaMeta.inspectLibraryAsset(id).catch((error: unknown) => (error instanceof Error ? error : new Error(String(error))));
    if ((row && !(row instanceof Error) && row.displayWidth !== undefined) || Date.now() > deadline) return row;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}

/**
 * iOS: full Photos access, asked for once. The system prompt waits on the phone until a person
 * taps "Allow Full Access"; a denied or limited answer skips the saver tests.
 */
async function hasPhotosAccess() {
  if (Platform.OS !== 'ios') return true;
  const current = await getPermissionsAsync(false, ['photo', 'video']);
  if (current.granted || !current.canAskAgain) return current.granted && current.accessPrivileges === 'all';
  const answer = await requestPermissionsAsync(false, ['photo', 'video']);
  return answer.granted && answer.accessPrivileges === 'all';
}

describe('media-saver: corpus', () => {
  it('saves photos and videos of every format family and reads them back', async (context) => {
    const manifest = await requireManifest(context);
    if (!(await hasPhotosAccess())) {
      for (const item of manifest.saver) report.add(item.id, 'save', 'skipped', { note: 'permission' });
      context.skip('skipped: permission. Allow full Photos access to the example app and run again.');
    }
    for (const item of manifest.saver) {
      const result = await timed(() => MediaSaver.saveFile({ uri: corpusFile(item.path).uri, collection: item.collection, album: item.album }));
      report.add(item.id, 'time', 'observe', { ms: Math.round(result.ms) });
      if (!checkOutcome(report, item.id, item.error, result.error, CODE) || !result.value) continue;
      const id = result.value;
      report.add(item.id, 'asset id', 'observe', { actual: id });

      const row = await readBack(id);
      if (!row || row instanceof Error) {
        report.add(item.id, 'read back', item.collection === 'downloads' ? 'observe' : 'fail', { expected: 'library row', actual: row ? messageOf(row) : 'undefined' });
        continue;
      }
      report.check(item.id, 'id round trip', row.id === id, id, row.id);
      const kind = KIND[item.collection];
      if (kind) report.check(item.id, 'kind', row.kind === kind, kind, row.kind);
      else report.add(item.id, 'kind', 'observe', { actual: row.kind });
      if (item.displayWidth !== undefined) {
        report.field(item.id, 'displayWidth', { eq: item.displayWidth }, row.displayWidth);
        report.field(item.id, 'displayHeight', { eq: item.displayHeight ?? null }, row.displayHeight);
      }
      if (item.durationMs !== undefined) report.field(item.id, 'durationMs', { eq: item.durationMs, tol: 150 }, row.durationMs);
      report.add(item.id, 'row', 'observe', { actual: { name: row.name, mimeType: row.mimeType, byteCount: row.byteCount } });
      // Android ids are content:// URIs, so the saved bytes can be read back and measured.
      if (Platform.OS === 'android' && item.byteCount) {
        const saved = await timed(() => MediaMeta.inspect(id));
        report.check(item.id, 'saved byteCount', saved.value?.byteCount === Number(item.byteCount), item.byteCount, saved.value?.byteCount ?? messageOf(saved.error));
      }
    }
    report.throwIfFailed();
  });

  it('rejects a nested album name and a missing file', async (context) => {
    const manifest = await requireManifest(context);
    if (!(await hasPhotosAccess())) return context.skip('skipped: permission');
    const photo = manifest.saver.find((item) => item.collection === 'images');
    if (!photo) return context.skip('no image in the saver cases');
    const nested = await timed(() => MediaSaver.saveFile({ uri: corpusFile(photo.path).uri, collection: 'images', album: 'Nitro/Nested' }));
    // Android albums are one folder name; a Photos album title may contain a slash (README).
    checkOutcome(report, 'album with a slash', { code: 'invalid-album', ios: { code: null } }, nested.error, CODE);
    const missing = await timed(() => MediaSaver.saveFile({ uri: corpusFile('media/photos/does-not-exist.jpg').uri, collection: 'images' }));
    checkOutcome(report, 'missing file', { code: 'not-found' }, missing.error, CODE);
    // MediaStore and Photos refuse a JPEG in the video collection; both map it to `unsupported`.
    const wrong = await timed(() => MediaSaver.saveFile({ uri: corpusFile(photo.path).uri, collection: 'videos' }));
    checkOutcome(report, 'photo into videos', { code: 'unsupported' }, wrong.error, CODE);
    report.throwIfFailed(['album with a slash', 'missing file', 'photo into videos']);
  });
});
