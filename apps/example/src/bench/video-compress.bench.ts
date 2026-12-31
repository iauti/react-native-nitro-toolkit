/**
 * @nitro-toolkit/video against react-native-compressor on real clips, with the settings of an
 * upload app: longest side 1920, 6 Mbit/s. Each file runs once per library; the order of the two
 * alternates from file to file. Results go to documents/video-bench.json, and the files that
 * @nitro-toolkit/video writes stay in video-out/ for quality checks on the Mac.
 *
 * Copy the clips to `video-in/` in the app's documents first: Android `files/` (adb push to
 * /data/local/tmp, then `run-as <app id> cp`), iOS `Documents/` (devicectl copy). Run with
 * `HARNESS_TEST_TIMEOUT_MS=900000 bun run bench -- --harnessRunner <runner> src/bench/video-compress.bench.ts`.
 */
import { Platform } from 'react-native';
import { Video as Compressor } from 'react-native-compressor';
import { afterAll, describe, it } from 'react-native-harness';
import { FileToolkit } from '@nitro-toolkit/files';
import { MediaMeta } from '@nitro-toolkit/media-meta';
import { getVideoErrorCode, Video } from '@nitro-toolkit/video';

const SETTINGS = { maxSize: 1920, bitRate: 6_000_000 };
const files = FileToolkit.getFileSystem();
const documents = files.location('documents', 'x').uri.replace(/\/x$/, '');
const inputDir = `${documents}/video-in`;
const outputDir = `${documents}/video-out`;

const NAMES = [
  '0edge-01-4k.mp4', '0edge-02-1080p-4mbps.mp4', '0edge-03-portrait-4k-hevc.mov', '0edge-04-audio-only.mp4',
  '0edge-05-fragmented-1080p-4mbps.mp4', '0edge-06-truncated.mp4', '0edge-08-empty.mp4',
  '0fmt-01.mp4', '0fmt-02.mov', '0fmt-03.m4v', '0fmt-04.3gp', '0fmt-05.mkv', '0fmt-06.webm', '0fmt-07.avi',
  '0fmt-08.mts', '0fmt-09.mpg', '0fmt-10.flv', '0fmt-11.wmv', '0fmt-12.f4v', '0fmt-13-hevc.mov', '0fmt-14.mxf',
];

interface Outcome {
  readonly ms: number;
  readonly ok: boolean;
  readonly error?: string;
  readonly byteCount?: number;
  readonly width?: number;
  readonly height?: number;
  readonly codec?: string;
  readonly durationMs?: number;
}

const rows: Record<string, unknown>[] = [];

async function describeOutput(uri: string): Promise<Partial<Outcome>> {
  const info = await MediaMeta.inspect(uri).catch(() => undefined);
  const rotated = info?.video?.rotationDegrees === 90 || info?.video?.rotationDegrees === 270;
  return {
    byteCount: info?.byteCount,
    width: rotated ? info?.video?.height : info?.video?.width,
    height: rotated ? info?.video?.width : info?.video?.height,
    codec: info?.video?.codec,
    durationMs: info?.durationMs,
  };
}

async function nitro(name: string): Promise<Outcome> {
  const started = performance.now();
  try {
    const video = await Video.createCompression({
      sourceUri: `${inputDir}/${name}`,
      outputUri: `${outputDir}/${name}.nitro.mp4`,
      ...SETTINGS,
    }).start();
    const ms = performance.now() - started;
    return { ms, ok: true, ...(await describeOutput(video.uri)) };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ms: performance.now() - started, ok: false, error: `${getVideoErrorCode(error) ?? 'other'}: ${message.slice(0, 200)}` };
  }
}

async function compressor(name: string): Promise<Outcome> {
  const started = performance.now();
  try {
    const uri = await Compressor.compress(`${inputDir}/${name}`, {
      compressionMethod: 'manual',
      minimumFileSizeForCompress: 0,
      maxSize: SETTINGS.maxSize,
      bitrate: SETTINGS.bitRate,
    });
    const ms = performance.now() - started;
    const output = await describeOutput(uri.startsWith('file://') ? uri : `file://${uri}`);
    await files.remove({ location: files.fromUri(uri.startsWith('file://') ? uri : `file://${uri}`), recursive: false, missing: 'ignore' }).catch(() => undefined);
    return { ms, ok: true, ...output };
  } catch (error) {
    return { ms: performance.now() - started, ok: false, error: (error instanceof Error ? error.message : String(error)).slice(0, 200) };
  }
}

afterAll(async () => {
  const writer = await files.openWriter({
    destination: files.location('documents', 'video-bench.json'),
    mode: 'replace',
    atomicity: 'preferred',
    createParentDirectories: true,
  });
  await writer.write(new TextEncoder().encode(JSON.stringify({ platform: Platform.OS, settings: SETTINGS, rows }, null, 2)).buffer as ArrayBuffer);
  await writer.commit();
  writer.close();
});

describe('video compression, one file at a time', () => {
  NAMES.forEach((name, index) => {
    it(name, async () => {
      const source = await MediaMeta.inspect(`${inputDir}/${name}`).catch(() => undefined);
      const order = index % 2 === 0 ? (['nitro', 'compressor'] as const) : (['compressor', 'nitro'] as const);
      const result: Record<string, unknown> = { name, sourceBytes: source?.byteCount, sourceDurationMs: source?.durationMs };
      for (const which of order) {
        if (which === 'compressor' && Platform.OS === 'ios' && !source?.video) {
          // react-native-compressor crashes the app on iOS (NSRangeException) without a video track.
          result[which] = { ms: 0, ok: false, error: 'skipped: no video track' };
          continue;
        }
        result[which] = which === 'nitro' ? await nitro(name) : await compressor(name);
      }
      rows.push(result);
      console.log(JSON.stringify(result));
    });
  });
});

describe('video compression, two files at a time', () => {
  it('nitro, the nine 1080p H.264 clips in pairs', async () => {
    const batch = NAMES.filter((name) => /^0fmt-(0[1-8]|10|12)/.test(name));
    const started = performance.now();
    for (let i = 0; i < batch.length; i += 2) {
      await Promise.all(batch.slice(i, i + 2).map((name) => nitro(name)));
    }
    rows.push({ name: 'parallel-2', files: batch.length, totalMs: performance.now() - started });
  });
});
