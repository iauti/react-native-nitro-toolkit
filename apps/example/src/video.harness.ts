import { afterAll, beforeAll, describe, expect, it } from 'react-native-harness';
import { FileToolkit } from '@nitro-toolkit/files';
import { MediaMeta } from '@nitro-toolkit/media-meta';
import { getVideoErrorCode, Video } from '@nitro-toolkit/video';

import { clip320Mp4Base64 } from './fixtures/video-fixtures';

const files = FileToolkit.getFileSystem();
const root = files.location('temporary', 'video-harness');
// 320x240 H.264 + AAC, 1 s, displayed rotated 90° (240x320).
const clip = files.location('temporary', 'video-harness/clip.mp4');
const text = files.location('temporary', 'video-harness/notes.txt');
const truncated = files.location('temporary', 'video-harness/truncated.mp4');
const empty = files.location('temporary', 'video-harness/empty.mp4');
const output = files.location('temporary', 'video-harness/out/clip.mp4');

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

async function codeOf(work: () => Promise<unknown>) {
  try {
    await work();
    return 'resolved';
  } catch (error) {
    return getVideoErrorCode(error) ?? String(error);
  }
}

beforeAll(async () => {
  await writeBase64(clip, clip320Mp4Base64);
  await writeBase64(text, btoa('not a video'));
  // The header promises samples past the end of the file.
  await writeBase64(truncated, btoa(atob(clip320Mp4Base64).slice(0, 8000)));
  await writeBase64(empty, '');
});

afterAll(async () => {
  await files.remove({ location: root, recursive: true, missing: 'ignore' });
});

describe('Video.createCompression', () => {
  it('writes H.264 and AAC in MP4 that keeps the display size', async () => {
    const video = await Video.createCompression({
      sourceUri: clip.uri,
      bitRate: 500_000,
    }).start();
    expect(video.uri.startsWith('file://')).toBe(true);
    expect(video.width).toBe(240);
    expect(video.height).toBe(320);
    expect(video.durationMs).toBeGreaterThan(900);
    expect(video.durationMs).toBeLessThan(1100);

    const info = await MediaMeta.inspect(video.uri);
    expect(info.byteCount).toBe(video.byteCount);
    expect(info.video?.codec).toBe('h264');
    expect(info.audio?.codec).toBe('aac');
    const rotated = info.video?.rotationDegrees === 90 || info.video?.rotationDegrees === 270;
    expect(rotated ? info.video?.height : info.video?.width).toBe(240);
    expect(rotated ? info.video?.width : info.video?.height).toBe(320);
  });

  it('scales the longest side down to maxSize and writes to outputUri', async () => {
    const video = await Video.createCompression({
      sourceUri: clip.uri,
      outputUri: output.uri,
      maxSize: 256,
      bitRate: 200_000,
    }).start();
    expect(video.uri).toBe(output.uri);
    expect(video.width).toBe(192);
    expect(video.height).toBe(256);
    expect(Number((await files.stat(output))?.byteCount)).toBe(video.byteCount);
  });

  it('reports progress up to 1', async () => {
    const compression = Video.createCompression({ sourceUri: clip.uri, bitRate: 500_000 });
    const seen: number[] = [];
    const subscription = compression.addOnProgressListener((progress) => seen.push(progress));
    await compression.start();
    subscription.remove();
    expect(compression.progress).toBe(1);
    expect(seen[seen.length - 1]).toBe(1);
    expect(seen.every((value) => value >= 0 && value <= 1)).toBe(true);
  });

  it('rejects a second start', async () => {
    const compression = Video.createCompression({ sourceUri: clip.uri, bitRate: 500_000 });
    const first = compression.start();
    expect(await codeOf(() => compression.start())).toBe('invalid-state');
    await first;
  });

  it('cancels, and deletes the output', async () => {
    const compression = Video.createCompression({
      sourceUri: clip.uri,
      outputUri: output.uri,
      bitRate: 500_000,
    });
    await files.remove({ location: output, recursive: false, missing: 'ignore' });
    const started = compression.start();
    compression.cancel();
    expect(await codeOf(() => started)).toBe('cancelled');
    expect(await files.stat(output)).toBeFalsy();
    // After the Promise settles, cancel does nothing.
    compression.cancel();
  });

  it('cancel before start does nothing', async () => {
    const compression = Video.createCompression({ sourceUri: clip.uri, bitRate: 500_000 });
    compression.cancel();
    expect((await compression.start()).width).toBe(240);
  });

  it('rejects a missing source with not-found', async () => {
    const missing = files.location('temporary', 'video-harness/missing.mp4');
    expect(await codeOf(() => Video.createCompression({ sourceUri: missing.uri, bitRate: 1 }).start())).toBe('not-found');
  });

  it('rejects a file that is not a video with unsupported', async () => {
    expect(await codeOf(() => Video.createCompression({ sourceUri: text.uri, bitRate: 500_000 }).start())).toBe('unsupported');
  });

  it('rejects a damaged or empty file with unsupported', async () => {
    const reject = (source: typeof clip) =>
      Video.createCompression({ sourceUri: source.uri, bitRate: 500_000 }).start().then(
        () => 'resolved',
        (error: unknown) => `${getVideoErrorCode(error)}: ${error instanceof Error ? error.message.slice(0, 160) : error}`,
      );
    const results = [await reject(truncated), await reject(empty)];
    expect(results.map((result) => result.split(':')[0])).toEqual(['unsupported', 'unsupported']);
  });

  it('rejects bad options when it creates the compression', async () => {
    expect(await codeOf(async () => Video.createCompression({ sourceUri: 'https://example.com/a.mp4', bitRate: 1 }))).toBe('invalid-uri');
    expect(await codeOf(async () => Video.createCompression({ sourceUri: clip.uri, bitRate: 0 }))).toBe('invalid-options');
    expect(await codeOf(async () => Video.createCompression({ sourceUri: clip.uri, bitRate: 1, maxSize: -1 }))).toBe('invalid-options');
  });
});
