// Pattern `nitro-corpus-v1`, the twin of `forEachPatternBlock` in scripts/corpus/common.mjs:
// 1 MiB blocks; block k is a fixed xorshift32 block with k as a little-endian uint64 in its
// first 8 bytes. scripts/corpus/self-check.mjs checks that both produce the same bytes.
export const PATTERN_BLOCK_SIZE = 1 << 20;
const SEED = 0x9e3779b9;

let base: Uint8Array | undefined;

function baseBlock(): Uint8Array {
  if (base) return base;
  const words = new Uint32Array(PATTERN_BLOCK_SIZE / 4);
  let state = SEED >>> 0;
  for (let i = 0; i < words.length; i++) {
    state ^= state << 13;
    state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    words[i] = state;
  }
  // The words are written little-endian on every platform React Native runs on.
  base = new Uint8Array(words.buffer);
  return base;
}

/** Block `index` of a pattern file of `byteCount` bytes, as a new buffer. */
export function patternBlock(index: bigint, byteCount: bigint): ArrayBuffer {
  const size = BigInt(PATTERN_BLOCK_SIZE);
  const remaining = byteCount - index * size;
  const length = Number(remaining < size ? remaining : size);
  const block = baseBlock().slice(0, length);
  const header = new Uint8Array(8);
  const view = new DataView(header.buffer);
  view.setUint32(0, Number(index & 0xffffffffn), true);
  view.setUint32(4, Number(index >> 32n), true);
  block.set(header.subarray(0, Math.min(8, length)));
  return block.buffer;
}

export function patternBlockCount(byteCount: bigint): bigint {
  const size = BigInt(PATTERN_BLOCK_SIZE);
  return (byteCount + size - 1n) / size;
}

/** The byte at `offset` of any pattern file (blocks do not depend on the file size). */
export function patternByteAt(offset: number): number {
  const index = Math.floor(offset / PATTERN_BLOCK_SIZE);
  const within = offset % PATTERN_BLOCK_SIZE;
  if (within >= 8) return baseBlock()[within];
  // Block index as a little-endian uint64; indexes stay below 2^32 for files under 4 PiB.
  return within < 4 ? (index >>> (8 * within)) & 0xff : 0;
}
