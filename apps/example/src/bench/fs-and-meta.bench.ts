/**
 * expo-file-system vs @nitro-toolkit/files, and react-native-compressor
 * getVideoMetaData vs @nitro-toolkit/media-meta, on the operations of a
 * media upload: check, copy and delete files, and read a video's header. Writes results to documents/bench-results.json.
 *
 * Run with `bun run bench -- --harnessRunner <ios|android>`.
 *
 * Optional large-video input: push a file to `<temporary>/bench-input/large.mp4`
 * (iOS `tmp/`, Android `cache/Temporary/` in the app container) before running;
 * the metadata rows for it are skipped when it is absent.
 */
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { getVideoMetaData } from 'react-native-compressor';
import { afterAll, beforeAll, describe, expect, it } from 'react-native-harness';
import { FileToolkit } from '@nitro-toolkit/files';
import { MediaMeta } from '@nitro-toolkit/media-meta';

import { clipMp4Base64 } from '../fixtures/media-fixtures';
import { bench, compare, type BenchResult } from './benchmark';

const MIB = 1024 * 1024;
const LARGE_FILE_BYTES = 256 * MIB;
const WRITE_CHUNK_BYTES = 8 * MIB;
const SMALL_FILE_COUNT = 300;
const STAT_RUNS = 200;
const COPY_RUNS = 3;
const LIST_RUNS = 20;
const METADATA_RUNS = 30;

const files = FileToolkit.getFileSystem();
const root = files.location('temporary', 'bench');
const at = (relativePath: string) => files.location('temporary', `bench/${relativePath}`);
const largeSource = at('large.bin');
const smallDir = at('small');
const clip = at('clip.mp4');
const pushedVideo = files.location('temporary', 'bench-input/large.mp4');
const toPath = (uri: string) => decodeURIComponent(uri.replace('file://', ''));

const results: BenchResult[] = [];
const record = async (result: Promise<BenchResult>) => {
  results.push(await result);
};

async function writeBytes(destination: typeof clip, chunk: Uint8Array, total: number) {
  const writer = await files.openWriter({
    destination,
    mode: 'replace',
    atomicity: 'preferred',
    createParentDirectories: true,
  });
  for (let written = 0; written < total; written += chunk.byteLength) {
    await writer.write(chunk.buffer as ArrayBuffer);
  }
  await writer.commit();
  writer.close();
}

beforeAll(async () => {
  const chunk = new Uint8Array(WRITE_CHUNK_BYTES);
  for (let i = 0; i < chunk.length; i += 4096) chunk[i] = i % 251;
  await writeBytes(largeSource, chunk, LARGE_FILE_BYTES);
  const clipBytes = Uint8Array.from(atob(clipMp4Base64), (c) => c.charCodeAt(0));
  await writeBytes(clip, clipBytes, clipBytes.byteLength);
  new Directory(smallDir.uri).create({ intermediates: true, idempotent: true });
  for (let i = 0; i < SMALL_FILE_COUNT; i++) {
    new File(`${smallDir.uri}/f${i}.txt`).write(`file ${i}`);
  }
});

afterAll(async () => {
  await files.remove({ location: root, recursive: true, missing: 'ignore' });
  const output = new File(Paths.document, 'bench-results.json');
  output.write(JSON.stringify({ platform: Platform.OS, version: Platform.Version, results }, null, 2));
  console.log(`BENCH_RESULTS ${JSON.stringify(results)}`);
});

describe('file system: expo-file-system vs filetoolkit', () => {
  it('stat a file', async () => {
    await record(bench('stat · expo File.size', STAT_RUNS, () => new File(largeSource.uri).size));
    await record(bench('stat · filetoolkit stat', STAT_RUNS, () => files.stat(largeSource)));
  });

  it('exists check', async () => {
    await record(bench('exists · expo Paths.info', STAT_RUNS, () => Paths.info(largeSource.uri).exists));
    await record(
      bench('exists · filetoolkit stat', STAT_RUNS, async () => (await files.stat(largeSource)) != null),
    );
  });

  it('list a directory of 300 files', async () => {
    await record(bench('list · expo Directory.list', LIST_RUNS, () => new Directory(smallDir.uri).list()));
    await record(
      bench('list · filetoolkit list', LIST_RUNS, () =>
        files.list({ directory: smallDir, recursive: false, maxEntryCount: 1000n }),
      ),
    );
  });

  it('copy a 256 MiB file', async () => {
    await record(
      bench('copy 256 MiB · expo File.copy', COPY_RUNS, () =>
        // One destination per library keeps peak disk use at 3 × 256 MiB on a 2 GB emulator.
        new File(largeSource.uri).copy(new File(at('expo-copy.bin').uri), { overwrite: true }),
      ),
    );
    await record(
      bench('copy 256 MiB · filetoolkit copy', COPY_RUNS, () =>
        files.copy({
          source: largeSource,
          destination: at('ftk-copy.bin'),
          collision: 'replace',
          atomicity: 'preferred',
          followSymbolicLinks: true,
        }),
      ),
    );
  });

  it('delete 300 small files', async () => {
    await record(
      bench('delete 300 · expo File.delete', 1, () => {
        for (let i = 0; i < SMALL_FILE_COUNT; i++) new File(`${smallDir.uri}/f${i}.txt`).delete();
      }),
    );
    for (let i = 0; i < SMALL_FILE_COUNT; i++) new File(`${smallDir.uri}/f${i}.txt`).write(`file ${i}`);
    await record(
      bench('delete 300 · filetoolkit remove', 1, async () => {
        for (let i = 0; i < SMALL_FILE_COUNT; i++) {
          await files.remove({ location: at(`small/f${i}.txt`), recursive: false, missing: 'fail' });
        }
      }),
    );
  });
});

describe('video metadata: react-native-compressor vs media-meta', () => {
  it('0.5 s 64×48 clip', async () => {
    const path = toPath(clip.uri);
    results.push(
      ...(await compare(METADATA_RUNS, [
        { name: 'metadata clip · compressor', operation: () => getVideoMetaData(path) },
        { name: 'metadata clip · media-meta', operation: () => MediaMeta.inspect(path) },
      ])),
    );
  });

  it('pushed large video, when present', async () => {
    if ((await files.stat(pushedVideo)) == null) return;
    const path = toPath(pushedVideo.uri);
    results.push(
      ...(await compare(METADATA_RUNS, [
        { name: 'metadata large · compressor', operation: () => getVideoMetaData(path) },
        { name: 'metadata large · media-meta', operation: () => MediaMeta.inspect(path) },
      ])),
    );
    // Both must agree on what the upload policy reads.
    const [legacy, next] = [await getVideoMetaData(path), await MediaMeta.inspect(path)];
    expect(Math.round(next.durationMs ?? 0) / 1000).toBeCloseTo(legacy.duration, 0);
    console.log(`BENCH_AGREEMENT ${JSON.stringify({ legacy, next })}`);
  });
});
