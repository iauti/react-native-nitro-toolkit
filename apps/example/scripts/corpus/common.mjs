// Shared by build.mjs, push.mjs and pull-and-verify.mjs: paths, arguments, commands and the
// deterministic byte pattern that the phone regenerates (src/real-world/pattern.ts is its twin).
import { Buffer } from 'node:buffer';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const appRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const corpusRoot = join(appRoot, '.corpus');
export const filesRoot = join(corpusRoot, 'files');
export const manifestPath = join(corpusRoot, 'manifest.json');
export const BUNDLE_ID = 'com.margelo.nitrofiletoolkit.example';
/** Folder names below the app's documents directory. */
export const DEVICE_CORPUS = 'corpus';
export const DEVICE_OUT = 'corpus-out';

/** `--name value` and `--flag` arguments. */
export function parseArgs(argv = process.argv.slice(2)) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (!key.startsWith('--')) throw new Error(`unexpected argument ${key}`);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) args[key.slice(2)] = true;
    else args[key.slice(2)] = argv[++i];
  }
  return args;
}

/** Runs a command, throws with its stderr when it fails, and returns stdout. */
export function run(command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: options.encoding ?? 'utf8', maxBuffer: 1 << 30, ...options });
  if (result.error) throw result.error;
  if (result.status !== 0 && !options.allowFailure) {
    const stderr = Buffer.isBuffer(result.stderr) ? result.stderr.toString() : result.stderr;
    throw new Error(`${command} ${args.join(' ')} exited with ${result.status}\n${stderr}`);
  }
  return options.allowFailure ? result : result.stdout;
}

export async function sha256File(path) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path, { highWaterMark: 1 << 20 })) hash.update(chunk);
  return hash.digest('hex');
}

/**
 * Pattern `nitro-corpus-v1`: blocks of 1 MiB. Block k is a fixed xorshift32 block whose first
 * 8 bytes are replaced by k as a little-endian uint64; the file is the blocks in order, cut at
 * its size. Deflate finds no repeats inside 32 KiB, so the data does not compress.
 */
export const PATTERN = { name: 'nitro-corpus-v1', blockSize: 1 << 20, seed: 0x9e3779b9 };

export function patternBaseBlock() {
  const block = Buffer.alloc(PATTERN.blockSize);
  let state = PATTERN.seed >>> 0;
  for (let at = 0; at < block.length; at += 4) {
    state ^= state << 13;
    state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    block.writeUInt32LE(state, at);
  }
  return block;
}

/** Calls `onChunk` with each block of a pattern file of `byteCount` bytes (a bigint). */
export function forEachPatternBlock(byteCount, onChunk) {
  const base = patternBaseBlock();
  const size = BigInt(PATTERN.blockSize);
  const blocks = (byteCount + size - 1n) / size;
  for (let k = 0n; k < blocks; k++) {
    const block = Buffer.from(base);
    block.writeBigUInt64LE(k, 0);
    const remaining = byteCount - k * size;
    onChunk(remaining < size ? block.subarray(0, Number(remaining)) : block);
  }
}

export function patternSha256(byteCount) {
  const hash = createHash('sha256');
  forEachPatternBlock(byteCount, (chunk) => hash.update(chunk));
  return hash.digest('hex');
}
