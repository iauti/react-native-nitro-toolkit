// Checks that the phone-side helpers match the Mac-side ones: `bun scripts/corpus/self-check.mjs`
// (bun runs the TypeScript sources directly).
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { createHash, randomBytes } from 'node:crypto';

import { Sha256 } from '../../src/real-world/sha256.ts';
import { patternBlock, patternBlockCount, patternByteAt } from '../../src/real-world/pattern.ts';
import { forEachPatternBlock } from './common.mjs';

for (const length of [0, 1, 55, 56, 63, 64, 65, 119, 120, 1000, 100_003]) {
  const data = randomBytes(length);
  const pieces = new Sha256();
  for (let at = 0; at < length; at += 37) pieces.update(data.subarray(at, at + 37));
  assert.equal(pieces.digestHex(), createHash('sha256').update(data).digest('hex'), `sha256 of ${length} bytes`);
}

for (const size of [5n, 1n << 20n, (3n << 20n) + 524_289n]) {
  const mac = createHash('sha256');
  forEachPatternBlock(size, (chunk) => mac.update(chunk));
  const phone = createHash('sha256');
  for (let k = 0n; k < patternBlockCount(size); k++) phone.update(new Uint8Array(patternBlock(k, size)));
  assert.equal(phone.digest('hex'), mac.digest('hex'), `pattern of ${size} bytes`);
}
const blocks = [];
forEachPatternBlock(3n << 20n, (chunk) => blocks.push(Buffer.from(chunk)));
const bytes = Buffer.concat(blocks);
for (const offset of [0, 3, 7, 8, 9, 1 << 20, (1 << 20) + 1, (2 << 20) + 8, (3 << 20) - 1]) {
  assert.equal(patternByteAt(offset), bytes[offset], `patternByteAt(${offset})`);
}
console.log('self-check: sha256.ts and pattern.ts match node:crypto and common.mjs');
