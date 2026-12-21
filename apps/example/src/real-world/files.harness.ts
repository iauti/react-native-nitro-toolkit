// @nitro-toolkit/files against the pushed corpus. Oracles: sha-256 and sizes from the Mac
// (scripts/corpus/build.mjs), the JS Sha256 in ./sha256, and pattern `nitro-corpus-v1`.
import { Platform } from 'react-native';
import { afterAll, describe, it } from 'react-native-harness';
import type { FileLocation } from '@nitro-toolkit/files';

import {
  codePoints,
  corpusFile,
  files,
  lackOfSpace,
  listTree,
  messageOf,
  outAt,
  Report,
  requireManifest,
  timed,
  writePattern,
} from './corpus';
import { patternByteAt } from './pattern';
import { Sha256 } from './sha256';

const report = new Report('files');
afterAll(() => report.save());

const CODE = /\[file-toolkit\/([a-z-]+)\]/;
const codeOf = (error: unknown) => (error === undefined ? 'resolved' : (messageOf(error).match(CODE)?.[1] ?? messageOf(error)));
const STREAM_LIMIT = 16n << 20n;
/** UTF-8 byte count of well-formed text: 1–3 bytes per code unit, 4 per surrogate pair. */
const utf8Length = (text: string) =>
  [...text].reduce((sum, char) => {
    const code = char.codePointAt(0) ?? 0;
    return sum + (code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4);
  }, 0);
const hashOf = (location: FileLocation) => files.hash({ source: location, algorithm: 'sha-256' }).catch(codeOf);

/** Reads a file with `chunkSize` and checks the chunk contract; returns the JS sha-256 and size. */
async function streamRead(caseId: string, location: FileLocation, chunkSize: bigint) {
  const reader = await files.openReader(location);
  const hash = new Sha256();
  let offset = 0n;
  let calls = 0;
  const problems: string[] = [];
  try {
    for (;;) {
      const chunk = await reader.read(chunkSize);
      calls++;
      if (chunk.offset !== offset) problems.push(`chunk ${calls}: offset ${chunk.offset}, expected ${offset}`);
      if (BigInt(chunk.data.byteLength) > chunkSize) problems.push(`chunk ${calls}: ${chunk.data.byteLength} bytes > ${chunkSize}`);
      hash.update(new Uint8Array(chunk.data));
      offset += BigInt(chunk.data.byteLength);
      if (reader.position !== offset) problems.push(`chunk ${calls}: position ${reader.position}, expected ${offset}`);
      if (chunk.isEndOfFile) break;
      if (chunk.data.byteLength === 0) {
        problems.push(`chunk ${calls}: empty chunk without isEndOfFile`);
        break;
      }
    }
    const after = await reader.read(chunkSize);
    if (after.data.byteLength !== 0 || !after.isEndOfFile) problems.push(`read after the end: ${after.data.byteLength} bytes, isEndOfFile ${after.isEndOfFile}`);
  } finally {
    reader.close();
  }
  report.check(caseId, 'chunk contract', problems.length === 0, 'offsets continuous, position follows, one end marker', problems.slice(0, 5));
  return { sha256: hash.digestHex(), byteCount: offset, calls };
}

describe('files: corpus', () => {
  it('stat and sha-256 match the Mac for every corpus file', async (context) => {
    const manifest = await requireManifest(context);
    let manyBad = 0;
    let hashedBytes = 0n;
    let hashMs = 0;
    for (const file of manifest.files) {
      const id = file.category === 'many' ? 'many/*' : file.path;
      const location = corpusFile(file.path);
      const { value: info, error: statError } = await timed(() => files.stat(location));
      if (!info) {
        report.add(id, `stat ${file.path}`, 'fail', { expected: 'file', actual: statError ? messageOf(statError) : 'missing' });
        continue;
      }
      const { value: sha256, error, ms } = await timed(() => files.hash({ source: location, algorithm: 'sha-256' }));
      hashMs += ms;
      hashedBytes += BigInt(file.byteCount);
      const ok = info.kind === 'file' && info.byteCount === BigInt(file.byteCount) && sha256 === file.sha256;
      if (file.category === 'many') {
        if (!ok) manyBad++;
        if (!ok) report.add(id, file.path, 'fail', { expected: [file.byteCount, file.sha256], actual: [info.kind, info.byteCount, sha256 ?? codeOf(error)] });
        continue;
      }
      report.check(id, 'kind', info.kind === 'file', 'file', info.kind);
      report.check(id, 'byteCount', info.byteCount === BigInt(file.byteCount), file.byteCount, info.byteCount);
      report.check(id, 'sha-256', sha256 === file.sha256, file.sha256, sha256 ?? codeOf(error));
      if (file.category === 'big') report.time(`hash sha-256 ${file.path}`, ms, BigInt(file.byteCount));
    }
    const manyCount = manifest.files.filter((file) => file.category === 'many').length;
    report.check('many/*', 'all files match', manyBad === 0, `${manyCount} files`, `${manyCount - manyBad} match`);
    report.time(`hash sha-256 of ${manifest.files.length} files`, hashMs, hashedBytes);
    report.throwIfFailed();
  });

  it('empty directories survive the push', async (context) => {
    const manifest = await requireManifest(context);
    for (const dir of manifest.emptyDirs) {
      const info = await files.stat(corpusFile(dir));
      report.check(`emptyDir ${dir}`, 'kind', info?.kind === 'directory', 'directory', info?.kind ?? 'missing', 'push.mjs creates them; a miss means the copy step dropped them');
      if (info?.kind === 'directory') {
        const page = await files.list({ directory: corpusFile(dir), maxEntryCount: 10n, recursive: true });
        report.check(`emptyDir ${dir}`, 'list', page.items.length === 0 && page.nextCursor === undefined, 'no items', page.items.map((item) => item.name));
      }
    }
    report.throwIfFailed(manifest.emptyDirs.map((dir) => `emptyDir ${dir}`));
  });

  it('streamed reads give the same bytes as the Mac (files up to 16 MiB)', async (context) => {
    const manifest = await requireManifest(context);
    const ids: string[] = [];
    let bytes = 0n;
    let ms = 0;
    for (const file of manifest.files) {
      if (file.category === 'many' || BigInt(file.byteCount) > STREAM_LIMIT) continue;
      const id = `stream ${file.path}`;
      ids.push(id);
      // An odd chunk size so chunk ends never line up with page or block sizes.
      const result = await timed(() => streamRead(id, corpusFile(file.path), 65_537n));
      ms += result.ms;
      bytes += BigInt(file.byteCount);
      if (!result.value) {
        report.add(id, 'read', 'fail', { expected: 'resolved', actual: messageOf(result.error) });
        continue;
      }
      report.check(id, 'byteCount', result.value.byteCount === BigInt(file.byteCount), file.byteCount, result.value.byteCount);
      report.check(id, 'sha-256 (JS)', result.value.sha256 === file.sha256, file.sha256, result.value.sha256);
    }
    report.time('streamed read + JS sha-256, 64 KiB + 1 chunks', ms, bytes);

    const text = manifest.files.find((file) => file.path === 'text/utf8.txt');
    if (text) {
      const id = 'stream text/utf8.txt 1-byte chunks';
      ids.push(id);
      const result = await streamRead(id, corpusFile(text.path), 1n);
      report.check(id, 'sha-256 (JS)', result.sha256 === text.sha256, text.sha256, result.sha256);
      report.add(id, 'read calls', 'observe', { expected: `${text.byteCount} or ${text.byteCount} + 1`, actual: result.calls, note: 'whether the end marker comes with the last byte' });
    }
    report.throwIfFailed(ids);
  });

  it('streams the 200 MiB pattern file in 1 MiB chunks and seeks into it', async (context) => {
    const manifest = await requireManifest(context);
    const big = manifest.files.find((file) => file.category === 'big');
    if (!big) return context.skip('the corpus has no big file');
    const id = `big ${big.path}`;
    const size = BigInt(big.byteCount);
    const reader = await files.openReader(corpusFile(big.path));
    const problems: string[] = [];
    const sample = (data: Uint8Array, at: number, where: string) => {
      for (let i = 0; i < data.length; i++) {
        if (data[i] !== patternByteAt(at + i)) {
          problems.push(`${where}: byte ${at + i} is ${data[i]}, expected ${patternByteAt(at + i)}`);
          return;
        }
      }
    };
    try {
      const start = performance.now();
      let offset = 0;
      for (;;) {
        const chunk = await reader.read(1n << 20n);
        const data = new Uint8Array(chunk.data);
        if (chunk.offset !== BigInt(offset)) problems.push(`offset ${chunk.offset}, expected ${offset}`);
        // Every block header inside the chunk, plus its first and last 64 bytes.
        for (let header = Math.ceil(offset / (1 << 20)) * (1 << 20); header < offset + data.length; header += 1 << 20) {
          sample(data.subarray(header - offset, header - offset + 8), header, 'block header');
        }
        sample(data.subarray(0, 64), offset, 'chunk start');
        sample(data.subarray(Math.max(0, data.length - 64)), offset + Math.max(0, data.length - 64), 'chunk end');
        offset += data.length;
        if (chunk.isEndOfFile || data.length === 0 || problems.length > 20) break;
      }
      report.time('streamed read 1 MiB chunks (no JS hash)', performance.now() - start, size);
      report.check(id, 'bytes read', BigInt(offset) === size, big.byteCount, offset);

      for (const at of [0n, 1n, (1n << 20n) - 3n, (100n << 20n) + 5n, size - 10n]) {
        await reader.seek(at);
        const chunk = await reader.read(16n);
        if (chunk.offset !== at) problems.push(`seek ${at}: chunk offset ${chunk.offset}`);
        const expectedLength = Number(size - at < 16n ? size - at : 16n);
        if (chunk.data.byteLength !== expectedLength) problems.push(`seek ${at}: ${chunk.data.byteLength} bytes, expected ${expectedLength}`);
        sample(new Uint8Array(chunk.data), Number(at), `seek ${at}`);
      }
      const beyond = await timed(async () => {
        await reader.seek(size + 100n);
        return reader.read(16n);
      });
      report.add(id, 'seek past the end', 'observe', {
        actual: beyond.value ? { bytes: beyond.value.data.byteLength, isEndOfFile: beyond.value.isEndOfFile, offset: beyond.value.offset } : codeOf(beyond.error),
      });
    } finally {
      reader.close();
    }
    const closed = await timed(() => reader.read(1n));
    report.check(id, 'read after close', codeOf(closed.error) === 'invalid-operation', 'invalid-operation', codeOf(closed.error));
    report.check(id, 'sampled bytes and seeks', problems.length === 0, 'pattern bytes at every block header and chunk edge', problems.slice(0, 10));
    report.throwIfFailed([id]);
  });

  it('copies, moves and removes files with Unicode names', async (context) => {
    const manifest = await requireManifest(context);
    const root = outAt('files-ops');
    await files.remove({ location: root, recursive: true, missing: 'ignore' });
    await files.createDirectory({ location: outAt('files-ops/moved'), createParentDirectories: true });
    const ids: string[] = [];
    for (const name of manifest.names) {
      const id = `names ${name}`;
      ids.push(id);
      const sha256 = manifest.files.find((file) => file.path === `names/${name}`)?.sha256;
      const copy = outAt(`files-ops/${name}`);
      const moved = outAt(`files-ops/moved/${name}`);
      const copied = await timed(() => files.copy({ source: corpusFile(`names/${name}`), destination: copy, collision: 'fail', atomicity: 'required', followSymbolicLinks: false }));
      report.check(id, 'copy', !copied.error, 'resolved', copied.error ? messageOf(copied.error) : copied.value?.name);
      if (copied.error) continue;
      report.check(id, 'copied name', copied.value?.name.normalize('NFC') === name.normalize('NFC'), name, copied.value?.name);
      if (copied.value?.name !== name) report.add(id, 'name spelling', 'observe', { expected: codePoints(name), actual: codePoints(copied.value?.name ?? ''), note: 'same text, other Unicode normalization' });
      const copySha = await hashOf(copy);
      report.check(id, 'copy sha-256', copySha === sha256, sha256, copySha);
      const again = await timed(() => files.copy({ source: corpusFile(`names/${name}`), destination: copy, collision: 'fail', atomicity: 'preferred', followSymbolicLinks: false }));
      report.check(id, 'copy onto existing with collision fail', codeOf(again.error) === 'invalid-operation', 'invalid-operation', codeOf(again.error));
      const move = await timed(() => files.move({ source: copy, destination: moved, collision: 'fail', atomicity: 'required' }));
      report.check(id, 'move', !move.error, 'resolved', codeOf(move.error));
      const left = await files.stat(copy);
      report.check(id, 'source gone after move', left === undefined, 'undefined', left?.kind);
      const movedSha = await hashOf(moved);
      report.check(id, 'moved sha-256', movedSha === sha256, sha256, movedSha);
    }

    const listed = await listTree('corpus-out', 'files-ops/moved');
    const listedNames = listed.map((entry) => entry.path.normalize('NFC')).sort();
    const wanted = manifest.names.map((name) => name.normalize('NFC')).sort();
    report.check('names list', 'moved names listed', JSON.stringify(listedNames) === JSON.stringify(wanted), wanted, listedNames);
    ids.push('names list');

    const deep = await timed(() => files.copy({ source: corpusFile(manifest.deep.dir), destination: outAt('files-ops/deep'), collision: 'fail', atomicity: 'preferred', followSymbolicLinks: false }));
    report.check('deep copy', 'copy directory', !deep.error, 'resolved', codeOf(deep.error));
    const leafSha = manifest.files.find((file) => file.path === manifest.deep.leaf)?.sha256;
    const leaf = await hashOf(outAt(`files-ops/${manifest.deep.leaf}`));
    report.check('deep copy', '20-level leaf sha-256', leaf === leafSha, leafSha, leaf);
    const notEmpty = await timed(() => files.remove({ location: outAt('files-ops/deep'), recursive: false, missing: 'fail' }));
    report.check('deep copy', 'non-recursive remove of a full directory', codeOf(notEmpty.error) === 'invalid-operation', 'invalid-operation', codeOf(notEmpty.error));
    await files.remove({ location: root, recursive: true, missing: 'fail' });
    const removed = await files.stat(root);
    report.check('deep copy', 'recursive remove', removed === undefined, 'undefined', removed?.kind);
    const missing = await timed(() => files.remove({ location: root, recursive: true, missing: 'fail' }));
    report.check('deep copy', 'remove missing with missing fail', codeOf(missing.error) === 'invalid-operation', 'invalid-operation', codeOf(missing.error));
    ids.push('deep copy');
    report.throwIfFailed(ids);
  });

  it('lists 2,000 files in pages without gaps, repeats or hidden files', async (context) => {
    const manifest = await requireManifest(context);
    const directory = corpusFile(manifest.many.dir);
    const wanted = Array.from({ length: manifest.many.count }, (_, i) => `f${String(i).padStart(4, '0')}.txt`);
    const ids: string[] = [];
    let order: string[] | undefined;
    for (const pageSize of [1n, 7n, 100n, 2000n, 5000n]) {
      const id = `list many pageSize ${pageSize}`;
      ids.push(id);
      const seen: string[] = [];
      let cursor: string | undefined;
      let pages = 0;
      let oversized = 0;
      const start = performance.now();
      do {
        const page = await files.list({ directory, cursor, maxEntryCount: pageSize, recursive: false });
        pages++;
        if (BigInt(page.items.length) > pageSize) oversized++;
        seen.push(...page.items.map((item) => item.name));
        cursor = page.nextCursor;
      } while (cursor && pages <= manifest.many.count + 2);
      report.time(`list ${manifest.many.count} files, pages of ${pageSize}`, performance.now() - start);
      const unique = new Set(seen);
      report.check(id, 'count', seen.length === manifest.many.count, manifest.many.count, seen.length);
      report.check(id, 'no repeats', unique.size === seen.length, 0, seen.length - unique.size);
      report.check(id, 'no gaps', wanted.every((name) => unique.has(name)), 'every f0000–f1999', wanted.filter((name) => !unique.has(name)).slice(0, 10));
      report.check(id, 'hidden file skipped', !unique.has(manifest.many.hidden), `no ${manifest.many.hidden}`, unique.has(manifest.many.hidden) ? 'listed' : 'skipped');
      report.check(id, 'pages within maxEntryCount', oversized === 0, 0, oversized);
      report.check(id, 'same order as other page sizes', !order || JSON.stringify(order) === JSON.stringify(seen), 'stable order', order ? 'differs' : 'first run');
      order ??= seen;
    }
    report.add('list many order', 'sorted by name', order && JSON.stringify(order) === JSON.stringify(wanted) ? 'pass' : 'observe', {
      actual: order?.slice(0, 5),
      note: 'the API does not promise an order',
    });
    const zero = await timed(() => files.list({ directory, maxEntryCount: 0n, recursive: false }));
    report.check('list many zero', 'maxEntryCount 0', codeOf(zero.error) === 'invalid-operation', 'invalid-operation', codeOf(zero.error));
    ids.push('list many zero');

    const deep = await listTree('corpus/files', manifest.deep.dir);
    const leaf = manifest.deep.leaf.slice(manifest.deep.dir.length + 1);
    report.check('list deep recursive', 'leaf found', deep.some((entry) => entry.path === leaf && entry.kind === 'file'), leaf, deep.filter((entry) => entry.kind === 'file').map((entry) => entry.path));
    ids.push('list deep recursive');
    report.throwIfFailed(ids);
  });

  it('reads text in every encoding and rejects invalid text', async (context) => {
    const manifest = await requireManifest(context);
    const ids: string[] = [];
    for (const text of manifest.text) {
      const id = `text ${text.id}`;
      ids.push(id);
      const result = await timed(() => files.readText({ source: corpusFile(text.path), encoding: text.encoding, maxByteCount: 1n << 20n }));
      if (text.error) report.check(id, 'outcome', codeOf(result.error) === text.error, text.error, codeOf(result.error));
      else if (result.error) report.add(id, 'outcome', 'fail', { expected: 'resolved', actual: messageOf(result.error) });
      else report.field(id, 'text', text.expect ?? {}, result.value);
    }
    const limited = await timed(() => files.readText({ source: corpusFile('text/utf8.txt'), encoding: 'utf-8', maxByteCount: 10n }));
    report.check('text limit', 'maxByteCount 10 on a larger file', codeOf(limited.error) === 'resource-limit', 'resource-limit', codeOf(limited.error));
    ids.push('text limit');
    // Int64.max: iOS reads the file; Android caps maxByteCount at Int.MAX_VALUE and rejects.
    const huge = await timed(() => files.readText({ source: corpusFile('text/crlf.txt'), encoding: 'utf-8', maxByteCount: 2n ** 63n - 1n }));
    const hugeWanted = Platform.OS === 'ios' ? 'resolved' : 'resource-limit';
    report.check('text limit max', 'maxByteCount 2^63 - 1', codeOf(huge.error) === hugeWanted, hugeWanted, codeOf(huge.error));
    ids.push('text limit max');

    const sample = 'Grüße, мир, 日本語, 👋🏽 𝄞 — \u0000 nul and \r\n line end';
    for (const encoding of ['utf-8', 'utf-16le', 'utf-16be'] as const) {
      const id = `text round trip ${encoding}`;
      ids.push(id);
      const destination = outAt(`text/round-trip-${encoding}.txt`);
      const written = await files.writeText({ destination, text: sample, encoding, mode: 'replace', atomicity: 'required', createParentDirectories: true });
      const byteCount = encoding === 'utf-8' ? utf8Length(sample) : sample.length * 2;
      report.check(id, 'byteCount (no BOM)', written.byteCount === BigInt(byteCount), byteCount, written.byteCount);
      const back = await files.readText({ source: destination, encoding, maxByteCount: 1n << 20n });
      report.check(id, 'read back', back === sample, sample, back);
    }
    const bytes = Uint8Array.from({ length: 1000 }, (_, i) => (i * 37 + 11) & 0xff);
    const base64 = btoa(String.fromCharCode(...bytes));
    const binary = outAt('text/base64.bin');
    await files.writeText({ destination: binary, text: base64, encoding: 'base64', mode: 'replace', atomicity: 'preferred', createParentDirectories: true });
    const wantedSha = new Sha256().update(bytes).digestHex();
    const sha = await files.hash({ source: binary, algorithm: 'sha-256' });
    report.check('text base64', 'decoded bytes sha-256', sha === wantedSha, wantedSha, sha);
    const backBase64 = await files.readText({ source: binary, encoding: 'base64', maxByteCount: 1n << 20n });
    report.check('text base64', 'read back', backBase64 === base64, base64.slice(0, 40), backBase64.slice(0, 40));
    const lone = await timed(() => files.writeText({ destination: outAt('text/lone-surrogate.txt'), text: 'a\uD800b', encoding: 'utf-8', mode: 'replace', atomicity: 'preferred', createParentDirectories: true }));
    report.add('text lone surrogate', 'write utf-8', 'observe', { actual: lone.error ? codeOf(lone.error) : `${lone.value?.byteCount} bytes`, note: 'invalid-operation or a replacement character' });
    ids.push('text base64');
    report.throwIfFailed(ids);
  });

  it('keeps the old file until an atomic write commits', async (context) => {
    await requireManifest(context);
    const id = 'atomicity';
    const target = outAt('atomic/target.txt');
    await files.writeText({ destination: target, text: 'old', encoding: 'utf-8', mode: 'replace', atomicity: 'required', createParentDirectories: true });

    const writer = await files.openWriter({ destination: target, mode: 'replace', atomicity: 'required', createParentDirectories: false });
    await writer.write(new Uint8Array(4096).fill(0x6e).buffer);
    await writer.flush();
    const during = await files.readText({ source: target, encoding: 'utf-8', maxByteCount: 1n << 20n });
    report.check(id, 'old content while writing', during === 'old', 'old', during.slice(0, 20));
    await writer.abort();
    writer.close();
    const afterAbort = await files.readText({ source: target, encoding: 'utf-8', maxByteCount: 1n << 20n });
    report.check(id, 'old content after abort', afterAbort === 'old', 'old', afterAbort.slice(0, 20));

    const committed = await files.openWriter({ destination: target, mode: 'replace', atomicity: 'required', createParentDirectories: false });
    await committed.write(new Uint8Array(4096).fill(0x6e).buffer);
    const info = await committed.commit();
    committed.close();
    report.check(id, 'commit byteCount', info.byteCount === 4096n, 4096, info.byteCount);

    const fresh = outAt('atomic/never.txt');
    const aborted = await files.openWriter({ destination: fresh, mode: 'create-new', atomicity: 'required', createParentDirectories: false });
    await aborted.write(new Uint8Array(10).buffer);
    await aborted.abort();
    aborted.close();
    const never = await files.stat(fresh);
    report.check(id, 'aborted new file does not exist', never === undefined, 'undefined', never?.kind);

    // The error may come from openWriter or from commit; either is fine, a replaced file is not.
    const exists = await timed(async () => {
      const writer = await files.openWriter({ destination: target, mode: 'create-new', atomicity: 'preferred', createParentDirectories: false });
      try {
        await writer.write(new Uint8Array(3).buffer);
        return await writer.commit();
      } finally {
        writer.close();
      }
    });
    report.check(id, 'create-new on an existing file', codeOf(exists.error) === 'invalid-operation', 'invalid-operation', codeOf(exists.error));
    const kept = await files.stat(target);
    report.check(id, 'existing file kept', kept?.byteCount === 4096n, 4096, kept?.byteCount);

    const append = await timed(() => files.writeText({ destination: target, text: 'tail', encoding: 'utf-8', mode: 'append', atomicity: 'required', createParentDirectories: false }));
    report.add(id, 'append with atomicity required', append.error ? 'observe' : 'pass', {
      actual: append.error ? codeOf(append.error) : append.value?.byteCount,
      expected: 4100,
      note: 'append cannot be atomic; an error is a valid answer',
    });

    // Staging files are hidden from list(); pull-and-verify.mjs looks for leftovers on the Mac.
    report.throwIfFailed([id]);
  });

  it('reports sane disk space', async (context) => {
    await requireManifest(context);
    for (const directory of ['documents', 'cache', 'temporary'] as const) {
      const space = await files.getDiskSpace(directory);
      const id = `disk space ${directory}`;
      report.check(id, 'available ≤ total', space.availableByteCount <= space.totalByteCount, 'available ≤ total', space);
      report.check(id, 'total over 8 GB', space.totalByteCount > 8_000_000_000n, '> 8 GB', space.totalByteCount);
      report.check(id, 'available over 0', space.availableByteCount > 0n, '> 0', space.availableByteCount);
    }
    report.throwIfFailed(['documents', 'cache', 'temporary'].map((directory) => `disk space ${directory}`));
  });

  it('writes generated files with a writer and hashes them', async (context) => {
    const manifest = await requireManifest(context);
    const ids: string[] = [];
    for (const generator of manifest.generators) {
      const id = `generate ${generator.id}`;
      ids.push(id);
      const byteCount = BigInt(generator.byteCount);
      if (generator.large) {
        const lack = await lackOfSpace(byteCount * 2n + (1n << 30n));
        if (lack) {
          report.add(id, 'write', 'skipped', { note: lack });
          continue;
        }
      }
      const destination = outAt(`generated/${generator.id}.bin`);
      const written = await timed(() => writePattern(destination, byteCount, generator.large ? 'preferred' : 'required'));
      if (!written.value) {
        report.add(id, 'write', 'fail', { expected: 'resolved', actual: messageOf(written.error) });
        continue;
      }
      report.time(`writer ${generator.id} (1 MiB writes)`, written.ms, byteCount);
      report.check(id, 'commit byteCount', written.value.byteCount === byteCount, generator.byteCount, written.value.byteCount);
      const hashed = await timed(() => files.hash({ source: destination, algorithm: 'sha-256' }));
      report.time(`hash sha-256 ${generator.id}`, hashed.ms, byteCount);
      report.check(id, 'sha-256', hashed.value === generator.sha256, generator.sha256, hashed.value ?? codeOf(hashed.error));
      // The large file is not pulled back; compress.harness.ts writes its own copy to zip.
      if (generator.large) await files.remove({ location: destination, recursive: false, missing: 'ignore' });
    }
    report.throwIfFailed(ids);
  });
});
