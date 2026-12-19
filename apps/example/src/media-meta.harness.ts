import { Asset, getPermissionsAsync } from 'expo-media-library';
import { Platform } from 'react-native';
import { afterAll, beforeAll, describe, expect, it } from 'react-native-harness';
import { FileToolkit } from 'react-native-nitro-filetoolkit';
import { getMediaMetaErrorCode, MediaMeta } from 'react-native-nitro-media-meta';

import { clipMp4Base64, hugeExifOffsetJpegBase64, photoJpegBase64 } from './fixtures/media-fixtures';

const files = FileToolkit.getFileSystem();
const root = files.location('temporary', 'media-meta-harness');
const clip = files.location('temporary', 'media-meta-harness/clip.mp4');
const photo = files.location('temporary', 'media-meta-harness/photo.jpg');
const hostilePhoto = files.location('temporary', 'media-meta-harness/hostile.jpg');
const text = files.location('temporary', 'media-meta-harness/notes.txt');

async function writeBase64(destination: typeof clip, base64: string) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const writer = await files.openWriter({
    destination,
    mode: 'replace',
    atomicity: 'preferred',
    createParentDirectories: true,
  });
  await writer.write(bytes.buffer);
  await writer.commit();
  writer.close();
}

beforeAll(async () => {
  await writeBase64(clip, clipMp4Base64);
  await writeBase64(photo, photoJpegBase64);
  await writeBase64(hostilePhoto, hugeExifOffsetJpegBase64);
  await writeBase64(text, btoa('not media'));
});

afterAll(async () => {
  await files.remove({ location: root, recursive: true, missing: 'ignore' });
});

describe('MediaMeta.inspect', () => {
  it('reads video and audio tracks from an MP4 header', async () => {
    const info = await MediaMeta.inspect(clip.uri);
    expect(info.kind).toBe('video');
    expect(info.name).toBe('clip.mp4');
    expect(info.mimeType).toBe('video/mp4');
    expect(info.byteCount).toBe(atob(clipMp4Base64).length);
    expect(info.durationMs).toBeGreaterThan(450);
    expect(info.durationMs).toBeLessThan(600);
    expect(info.video?.width).toBe(64);
    expect(info.video?.height).toBe(48);
    expect(info.video?.rotationDegrees).toBe(90);
    expect(info.video?.codec).toBe('h264');
    expect(Math.round(info.video?.frameRate ?? 0)).toBe(30);
    expect(info.audio?.codec).toBe('aac');
    // Sample-entry codes on both platforms: the shared C++ reader parsed the header.
    expect(info.video?.codecTag).toBe('avc1');
    expect(info.audio?.codecTag).toBe('mp4a');
    expect(info.bitRate).toBeGreaterThan(0);
    expect(info.audio?.sampleRate).toBe(44100);
    expect(info.audio?.channelCount).toBe(2);
    expect(info.tags.title).toBe('Harness clip');
    expect(info.tags.artist).toBe('Media Meta');
    expect(info.image).toBeUndefined();
    // ffmpeg writes creation time 0 (1904-01-01) when none is set: a placeholder, not a date.
    expect(info.capturedAt).toBeUndefined();
  });

  it('reads size, orientation, capture date and GPS from EXIF', async () => {
    const info = await MediaMeta.inspect(photo.uri);
    expect(info.kind).toBe('image');
    expect(info.mimeType).toBe('image/jpeg');
    expect(info.image).toEqual({
      width: 16,
      height: 8,
      rotationDegrees: 90,
      isMirrored: false,
    });
    expect(info.capturedAt?.toISOString()).toBe('2024-05-01T10:30:00.000Z');
    expect(info.location?.latitude).toBeCloseTo(37.3333, 3);
    expect(info.location?.longitude).toBeCloseTo(-122.01, 3);
    expect(info.location?.altitude).toBeCloseTo(10, 3);
    expect(info.tags.make).toBe('MediaMetaCam');
    expect(info.tags.model).toBe('Harness 1');
    expect(info.tags.software).toBe('fixture-gen');
    expect(info.video).toBeUndefined();
    expect(info.durationMs).toBeUndefined();
  });

  it('accepts an absolute path as well as a file URI', async () => {
    const path = decodeURIComponent(photo.uri.replace('file://', ''));
    const info = await MediaMeta.inspect(path);
    expect(info.image?.width).toBe(16);
  });

  it('rejects missing files and unsupported schemes with coded errors', async () => {
    const missing = files.location('temporary', 'media-meta-harness/missing.mp4');
    await expect(MediaMeta.inspect(missing.uri)).rejects.toThrow('[media-meta/not-found]');
    await expect(MediaMeta.inspect('https://example.com/a.mp4')).rejects.toThrow(
      '[media-meta/invalid-uri]',
    );
    const code = await MediaMeta.inspect(missing.uri).catch(getMediaMetaErrorCode);
    expect(code).toBe('not-found');
  });

  it('rejects a directory as unreadable', async () => {
    expect(await MediaMeta.inspect(root.uri).catch(getMediaMetaErrorCode)).toBe('unreadable');
  });

  it('ignores an EXIF time offset that is out of range', async () => {
    const info = await MediaMeta.inspect(hostilePhoto.uri);
    expect(info.kind).toBe('image');
  });

  it('reads many files at once', async () => {
    const infos = await Promise.all(Array.from({ length: 100 }, () => MediaMeta.inspect(clip.uri)));
    expect(infos.every((info) => info.kind === 'video')).toBe(true);
  });

  it('fills file fields of a file that is not media', async () => {
    const info = await MediaMeta.inspect(text.uri);
    expect(info.kind).toBe('unknown');
    expect(info.name).toBe('notes.txt');
    expect(info.byteCount).toBe('not media'.length);
    expect(info.video).toBeUndefined();
    expect(info.image).toBeUndefined();
  });
});

describe('MediaMeta.inspectLibraryAsset', () => {
  // Needs library access, granted before the run as in `bench/expo-vs-media-meta.bench.ts`: a
  // permission prompt would block it. The added asset stays, because a delete asks the user.
  it('reads the row of a library asset, and its file through the content URI on Android', async () => {
    const { granted } = await getPermissionsAsync(false, ['photo', 'video']);
    if (!granted) {
      console.warn('Skipped: no library access');
      return;
    }
    const { id } = await Asset.create(photo.uri);
    const row = await MediaMeta.inspectLibraryAsset(id);
    expect(row?.id).toBe(id);
    expect(row?.kind).toBe('image');
    expect(row?.mimeType).toBe('image/jpeg');
    expect(row?.byteCount).toBe(atob(photoJpegBase64).length);
    // 16×8 stored, turned by 90°.
    expect(row?.displayWidth).toBe(8);
    expect(row?.displayHeight).toBe(16);

    if (Platform.OS !== 'android') return;
    const info = await MediaMeta.inspect(id);
    expect(info.image?.width).toBe(16);
    expect(info.tags.make).toBe('MediaMetaCam');
    const missing = id.replace(/\d+$/, '999999999');
    expect(await MediaMeta.inspectLibraryAsset(missing).catch(getMediaMetaErrorCode)).toBeUndefined();
    expect(await MediaMeta.inspect(missing).catch(getMediaMetaErrorCode)).toBe('not-found');
  });

  it('rejects or resolves undefined for ids it cannot look up', async () => {
    const result = await MediaMeta.inspectLibraryAsset('not-an-asset').catch(getMediaMetaErrorCode);
    if (Platform.OS === 'android') {
      expect(result).toBe('invalid-uri');
    } else {
      // 'permission' without Photos access; `undefined` (no such asset) with it.
      expect([undefined, 'permission']).toContain(result);
    }
  });
});
