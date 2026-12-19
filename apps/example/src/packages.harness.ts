import { getPermissionsAsync } from 'expo-media-library';
import { Platform } from 'react-native';
import { afterAll, beforeAll, describe, expect, it } from 'react-native-harness';
import { FileToolkit, type FileLocation } from 'react-native-nitro-filetoolkit';
import { MediaMeta } from 'react-native-nitro-media-meta';
import { MediaSaver } from 'react-native-nitro-media-saver';
import { FileSharing } from 'react-native-nitro-share';
import { ZipArchive } from 'react-native-nitro-zip';

import { clipMp4Base64, photoJpegBase64 } from './fixtures/media-fixtures';

const files = FileToolkit.getFileSystem();
const at = (path: string) => files.location('temporary', `packages-harness/${path}`);

const write = (destination: FileLocation, text: string, encoding: 'utf-8' | 'base64' = 'utf-8') =>
  files.writeText({
    destination,
    text,
    encoding,
    mode: 'replace',
    atomicity: 'preferred',
    createParentDirectories: true,
  });
const read = (source: FileLocation, encoding: 'utf-8' | 'base64' = 'utf-8') =>
  files.readText({ source, encoding, maxByteCount: 1_000_000n });
const cleanUp = () =>
  files.remove({ location: files.location('temporary', 'packages-harness'), recursive: true, missing: 'ignore' });

beforeAll(async () => {
  await cleanUp();
  await write(at('photo 1.jpg'), photoJpegBase64, 'base64');
  await write(at('clip.mp4'), clipMp4Base64, 'base64');
});
afterAll(cleanUp);

describe('base64 files', () => {
  it('writes and reads bytes', async () => {
    const target = at('bytes.bin');
    await write(target, 'data:image/png;base64,AAEC\n/f7/', 'base64');
    expect((await files.stat(target))?.byteCount).toBe(6n);
    expect(await read(target, 'base64')).toBe('AAEC/f7/');
    expect(await read(at('photo 1.jpg'), 'base64')).toBe(photoJpegBase64);
    await write(target, '', 'base64');
    expect(await read(target, 'base64')).toBe('');
  });

  it('rejects invalid base64 and keeps the file', async () => {
    const target = at('kept.bin');
    await write(target, 'AAEC', 'base64');
    for (const text of ['AAE', 'AA*C', 'AA==AAEC', 'data:image/png;base64']) {
      await expect(write(target, text, 'base64')).rejects.toThrow('[file-toolkit/');
    }
    expect(await read(target, 'base64')).toBe('AAEC');
  });
});

describe('ZipArchive', () => {
  it('creates and extracts an archive', async () => {
    await write(at('in/one.txt'), 'one');
    await write(at('in/sub/été 100%.txt'), 'two '.repeat(50_000));
    const archive = at('out/a.zip');
    const zip = await ZipArchive.create({ source: at('in').uri, destination: archive.uri, collision: 'fail' });
    expect(zip.entryCount).toBe(3n);
    expect(zip.byteCount).toBe((await files.stat(archive))?.byteCount);
    expect(zip.byteCount).toBeLessThan(5_000n);

    const result = await ZipArchive.extract({
      source: zip.uri,
      destination: at('extracted').uri,
      collision: 'fail',
      maxByteCount: 1_000_000n,
    });
    expect(result.byteCount).toBe(200_003n);
    expect(result.uris.length).toBe(2);
    expect(await read(files.fromUri(result.uris[0]))).toBe('one');
    expect(await read(files.fromUri(result.uris[1]))).toBe('two '.repeat(50_000));
  });

  it('rejects with a code', async () => {
    const archive = at('out/b.zip').uri;
    await ZipArchive.create({ source: at('photo 1.jpg').uri, destination: archive, collision: 'replace' });
    await expect(
      ZipArchive.create({ source: at('in').uri, destination: archive, collision: 'fail' }),
    ).rejects.toThrow('[zip/already-exists]');
    const extract = (source: string, maxByteCount: bigint) =>
      ZipArchive.extract({ source, destination: at('rejected').uri, collision: 'fail', maxByteCount });
    await expect(extract(archive, 10n)).rejects.toThrow('[zip/limit-exceeded]');
    await expect(extract(at('clip.mp4').uri, 10n)).rejects.toThrow('[zip/invalid-archive]');
    await expect(extract(at('none.zip').uri, 10n)).rejects.toThrow('[zip/not-found]');
    await expect(extract('https://example.com/a.zip', 10n)).rejects.toThrow('[zip/invalid-uri]');
    expect(await files.stat(at('rejected'))).toBe(undefined);
  });
});

describe('FileSharing', () => {
  it('rejects files that cannot be shared', async () => {
    const share = async (...uris: string[]) => FileSharing.shareFiles({ uris });
    await expect(share()).rejects.toThrow('[share/invalid-uri]');
    await expect(share('https://example.com/a')).rejects.toThrow('[share/invalid-uri]');
    await expect(share(at('clip.mp4').uri, at('none').uri)).rejects.toThrow('[share/not-found]');
    await expect((async () => FileSharing.openFile({ uri: at('none').uri }))()).rejects.toThrow('[share/not-found]');
  });
});

describe('MediaSaver', () => {
  const save = async (file: string, collection: 'images' | 'videos' | 'audio' | 'downloads', album?: string) =>
    MediaSaver.saveFile({ uri: at(file).uri, collection, album });

  it('saves a photo and a video', async (context) => {
    // Without the permission, iOS asks and the test waits for an answer.
    if (Platform.OS === 'ios' && !(await getPermissionsAsync()).granted) context.skip();
    for (const [file, collection] of [['photo 1.jpg', 'images'], ['clip.mp4', 'videos']] as const) {
      const id = await save(file, collection, 'Nitro Toolkit');
      const saved = await MediaMeta.inspectLibraryAsset(id).catch(() => undefined);
      expect(id.length).toBeGreaterThan(10);
      if (Platform.OS === 'ios') expect(saved?.name).toBe(file);
      else expect((await MediaMeta.inspect(id)).byteCount).toBe(Number((await files.stat(at(file)))?.byteCount));
    }
  });

  it('saves any file to downloads on Android only', async () => {
    await write(at('note.txt'), 'note');
    const result = save('note.txt', 'downloads');
    if (Platform.OS === 'ios') await expect(result).rejects.toThrow('[media-saver/unsupported]');
    else expect((await result).startsWith('content://')).toBe(true);
  });

  it('rejects with a code', async () => {
    await expect(save('none.jpg', 'images')).rejects.toThrow('[media-saver/not-found]');
    await expect(save('photo 1.jpg', 'images', '')).rejects.toThrow('[media-saver/invalid-album]');
    if (Platform.OS === 'android') {
      await expect(save('photo 1.jpg', 'images', '../x')).rejects.toThrow('[media-saver/invalid-album]');
      await expect(save('photo 1.jpg', 'videos')).rejects.toThrow('[media-saver/');
    }
  });
});
