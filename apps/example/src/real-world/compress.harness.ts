// @nitro-toolkit/compress against the corpus ZIPs. Oracles: python zipfile on the Mac (names,
// sizes, sha-256 per entry) and the expected error per hostile archive. Zips the phone creates
// stay in Documents/corpus-out/created/ for pull-and-verify.mjs (unzip -t, python zipfile), which
// also looks for hidden `.nitro-zip-*.tmp` staging leftovers that list() cannot show.
import { afterAll, describe, it } from 'react-native-harness';
import { ZipArchive } from '@nitro-toolkit/compress';

import {
  checkOutcome,
  codePoints,
  corpusFile,
  forPlatform,
  files,
  lackOfSpace,
  listTree,
  messageOf,
  outAt,
  Report,
  requireManifest,
  timed,
  writePattern,
  type ExpectedFile,
} from './corpus';

const report = new Report('compress');
afterAll(() => report.save());

const CODE = /\[zip\/([a-z-]+)\]/;
const NO_LIMIT = 1n << 40n;
const nfc = (path: string) => path.normalize('NFC');

/** Paths of `uris` relative to `corpus-out/<dir>/`; foreign URIs are kept whole so they show up. */
function relativePaths(uris: string[], dir: string) {
  const marker = `/corpus-out/${dir}/`;
  return uris.map((uri) => {
    const path = decodeURIComponent(uri);
    const at = path.indexOf(marker);
    return at === -1 ? path : path.slice(at + marker.length);
  });
}

/** Compares an extracted tree with the expected files and directories; records one check each. */
async function compareTree(id: string, dir: string, uris: string[], expected: ExpectedFile[], dirs: string[] | undefined, sampled: boolean, fileCount: number) {
  const returned = relativePaths(uris, dir);
  const returnedNfc = new Set(returned.map(nfc));
  report.check(id, 'uris count', returned.length === fileCount, fileCount, returned.length);
  if (!sampled) {
    const wanted = new Set(expected.map((file) => nfc(file.path)));
    const missing = [...wanted].filter((path) => !returnedNfc.has(path));
    const extra = [...returnedNfc].filter((path) => !wanted.has(path));
    report.check(id, 'uris match the entries', missing.length === 0 && extra.length === 0, 'same paths', { missing, extra });
  }
  const respelled = returned.filter((path) => path !== nfc(path) && expected.some((file) => file.path === nfc(path)));
  if (respelled.length) report.add(id, 'uri spelling', 'observe', { actual: respelled.map(codePoints).slice(0, 5), note: 'NFD in URIs for NFC entry names' });

  const problems: string[] = [];
  for (const file of expected) {
    try {
      const location = outAt(`${dir}/${file.path}`);
      const info = await files.stat(location);
      if (!info) {
        problems.push(`${file.path}: missing`);
        continue;
      }
      if (info.kind !== 'file' || info.byteCount !== BigInt(file.byteCount)) problems.push(`${file.path}: ${info.kind} ${info.byteCount}, expected file ${file.byteCount}`);
      if (file.sha256) {
        const sha = await files.hash({ source: location, algorithm: 'sha-256' }).catch(messageOf);
        if (sha !== file.sha256) problems.push(`${file.path}: sha-256 ${sha}`);
      }
    } catch (error) {
      problems.push(`${file.path}: ${messageOf(error)}`);
    }
  }
  for (const path of dirs ?? []) {
    const info = await files.stat(outAt(`${dir}/${path}`)).catch(() => undefined);
    if (info?.kind !== 'directory') problems.push(`${path}/: ${info?.kind ?? 'missing'}, expected directory`);
  }
  report.check(id, sampled ? `${expected.length} sampled files` : 'files and directories', problems.length === 0, `${expected.length} files, ${dirs?.length ?? 0} directories`, problems.slice(0, 20));
}

describe('compress: corpus', () => {
  it('extracts every corpus ZIP or rejects it with the expected code', async (context) => {
    const manifest = await requireManifest(context);
    await files.remove({ location: outAt('extract'), recursive: true, missing: 'ignore' });
    await files.createDirectory({ location: outAt('extract'), createParentDirectories: true });
    for (const zip of manifest.zips) {
      const dir = `extract/${zip.id}`;
      const destination = outAt(dir);
      const result = await timed(() =>
        ZipArchive.extract({ source: corpusFile(zip.path).uri, destination: destination.uri, collision: 'fail', maxByteCount: BigInt(zip.maxByteCount) }),
      );
      report.add(zip.id, 'time', 'observe', { ms: Math.round(result.ms) });
      if (zip.byteCount) report.time(`extract ${zip.id}`, result.ms, BigInt(zip.byteCount));
      const resolved = checkOutcome(report, zip.id, zip.error, result.error, CODE);
      if (zip.error?.escape) {
        const outside = zip.error.escape.replace(/^(\.\.\/|\/)+/, '');
        for (const candidate of [`extract/${outside}`, outside]) {
          const escaped = await files.stat(outAt(candidate));
          report.check(zip.id, `no ${candidate}`, escaped === undefined, 'missing', escaped?.kind);
        }
      }
      if (!resolved || !result.value) {
        // A rejected archive leaves nothing behind in the destination (hidden staging files
        // are checked on the Mac).
        const left = await files.stat(destination);
        const listed = left?.kind === 'directory' ? await listTree('corpus-out', dir) : [];
        report.check(zip.id, 'nothing written on rejection', listed.length === 0, 'empty or missing destination', listed.map((entry) => entry.path).slice(0, 10));
        report.add(zip.id, 'destination after rejection', 'observe', { actual: left?.kind ?? 'missing' });
        continue;
      }
      // It should have been rejected: the outcome row already fails, and its names may be unsafe.
      if (forPlatform(zip.error ?? {}).code) continue;
      if (zip.byteCount !== undefined) report.check(zip.id, 'byteCount', result.value.byteCount === BigInt(zip.byteCount), zip.byteCount, result.value.byteCount);
      await compareTree(zip.id, dir, result.value.uris, zip.files ?? [], zip.dirs, zip.sampled ?? false, zip.fileCount ?? 0);
      if (zip.inner) {
        const inner = await timed(() =>
          ZipArchive.extract({ source: outAt(`${dir}/inner.zip`).uri, destination: outAt(`${dir}/inner-extracted`).uri, collision: 'fail', maxByteCount: NO_LIMIT }),
        );
        if (inner.value) await compareTree(`${zip.id} inner`, `${dir}/inner-extracted`, inner.value.uris, zip.inner.files, undefined, false, zip.inner.files.length);
        else report.add(`${zip.id} inner`, 'outcome', 'fail', { expected: 'resolved', actual: messageOf(inner.error) });
      }
      // The 65,600-entry tree is checked; leaving it would make pull-and-verify slow.
      if (zip.sampled) {
        const removed = await timed(() => files.remove({ location: destination, recursive: true, missing: 'fail' }));
        report.time(`remove ${zip.fileCount} extracted files`, removed.ms);
      }
    }
    report.throwIfFailed();
  });

  it('honours collision fail and replace', async (context) => {
    const manifest = await requireManifest(context);
    const zip = manifest.zips.find((item) => item.id === 'zip-r');
    if (!zip?.files) return context.skip('no zip-r case in the manifest');
    const id = 'collision';
    const destination = outAt('collision');
    await files.remove({ location: destination, recursive: true, missing: 'ignore' });
    const options = { source: corpusFile(zip.path).uri, destination: destination.uri, maxByteCount: NO_LIMIT };
    const first = await timed(() => ZipArchive.extract({ ...options, collision: 'fail' }));
    report.check(id, 'first extract', !first.error, 'resolved', first.error && messageOf(first.error));
    const extraFile = outAt('collision/kept-by-replace.txt');
    await files.writeText({ destination: extraFile, text: 'mine', encoding: 'utf-8', mode: 'replace', atomicity: 'none', createParentDirectories: false });
    const changed = outAt(`collision/${zip.files[0].path}`);
    await files.writeText({ destination: changed, text: 'changed', encoding: 'utf-8', mode: 'replace', atomicity: 'none', createParentDirectories: false });

    const again = await timed(() => ZipArchive.extract({ ...options, collision: 'fail' }));
    checkOutcome(report, id, { code: 'already-exists' }, again.error, CODE);
    const untouched = await files.readText({ source: changed, encoding: 'utf-8', maxByteCount: 1n << 20n });
    report.check(id, 'fail changes nothing', untouched === 'changed', 'changed', untouched.slice(0, 40));

    const replaced = await timed(() => ZipArchive.extract({ ...options, collision: 'replace' }));
    report.check(id, 'replace', !replaced.error, 'resolved', replaced.error && messageOf(replaced.error));
    const sha = await files.hash({ source: changed, algorithm: 'sha-256' });
    report.check(id, 'replaced file has the entry content', sha === zip.files[0].sha256, zip.files[0].sha256, sha);
    report.check(id, 'other files stay', (await files.stat(extraFile))?.kind === 'file', 'file', (await files.stat(extraFile))?.kind);

    const missing = await timed(() => ZipArchive.extract({ ...options, source: corpusFile('zips/does-not-exist.zip').uri, collision: 'fail' }));
    checkOutcome(report, 'missing archive', { code: 'not-found' }, missing.error, CODE);
    const http = await timed(() => ZipArchive.extract({ ...options, source: 'https://example.com/a.zip', collision: 'fail' }));
    checkOutcome(report, 'http archive', { code: 'invalid-uri' }, http.error, CODE);
    report.throwIfFailed([id, 'missing archive', 'http archive']);
  });

  it('creates ZIPs that extract back to the same bytes', async (context) => {
    const manifest = await requireManifest(context);
    await files.remove({ location: outAt('created'), recursive: true, missing: 'ignore' });
    await files.remove({ location: outAt('created-extract'), recursive: true, missing: 'ignore' });
    const ids = ['create collision'];
    for (const item of manifest.created) {
      const id = `create ${item.id}`;
      ids.push(id);
      const zip = outAt(`created/${item.id}.zip`);
      const created = await timed(() => ZipArchive.create({ source: corpusFile(item.source).uri, destination: zip.uri, collision: 'fail' }));
      if (!created.value) {
        report.add(id, 'outcome', 'fail', { expected: 'resolved', actual: messageOf(created.error) });
        continue;
      }
      report.time(`create ${item.id}`, created.ms, created.value.byteCount);
      report.check(id, 'entryCount', created.value.entryCount === BigInt(item.entryCount), item.entryCount, created.value.entryCount);
      const info = await files.stat(zip);
      report.check(id, 'byteCount matches stat', info?.byteCount === created.value.byteCount, info?.byteCount, created.value.byteCount);

      const back = await timed(() => ZipArchive.extract({ source: zip.uri, destination: outAt(`created-extract/${item.id}`).uri, collision: 'fail', maxByteCount: NO_LIMIT }));
      if (!back.value) {
        report.add(id, 'extract back', 'fail', { expected: 'resolved', actual: messageOf(back.error) });
        continue;
      }
      const entries = item.entries.filter((entry) => !entry.isDirectory);
      const expected = entries.map((entry) => ({ path: entry.name, byteCount: String(entry.size), sha256: entry.sha256 }));
      const dirs = item.entries.filter((entry) => entry.isDirectory).map((entry) => entry.name.replace(/\/$/, ''));
      await compareTree(id, `created-extract/${item.id}`, back.value.uris, expected, dirs, false, entries.length);
    }
    const twice = await timed(() => ZipArchive.create({ source: corpusFile('names').uri, destination: outAt('created/names.zip').uri, collision: 'fail' }));
    checkOutcome(report, 'create collision', { code: 'already-exists' }, twice.error, CODE);
    // pull-and-verify.mjs checks the zips; the extracted copies are not needed there.
    await files.remove({ location: outAt('created-extract'), recursive: true, missing: 'ignore' });
    report.throwIfFailed(ids);
  });

  it('zips and unzips the 4.2 GB generated file (corpus built with --large)', async (context) => {
    const manifest = await requireManifest(context);
    const large = manifest.generators.find((generator) => generator.large);
    if (!large) return context.skip('built without --large');
    const id = `large ${large.id}`;
    const byteCount = BigInt(large.byteCount);
    const lack = await lackOfSpace(byteCount * 3n + (1n << 30n));
    if (lack) {
      report.add(id, 'run', 'skipped', { note: lack });
      context.skip(lack);
    }
    const source = outAt('large-src/large.bin');
    const zip = outAt(`created/${large.id}.zip`);
    const back = outAt('large-extract');
    try {
      const written = await timed(() => writePattern(source, byteCount));
      report.check(id, 'write source', written.value?.byteCount === byteCount, large.byteCount, written.value?.byteCount ?? messageOf(written.error));
      report.time('write 4.2 GB pattern', written.ms, byteCount);

      await files.remove({ location: zip, recursive: false, missing: 'ignore' });
      const created = await timed(() => ZipArchive.create({ source: source.uri, destination: zip.uri, collision: 'fail' }));
      report.time('create zip of 4.2 GB', created.ms, byteCount);
      report.check(id, 'create', created.value?.entryCount === 1n, 1, created.value?.entryCount ?? messageOf(created.error));
      if (!created.value) return;
      await files.remove({ location: source, recursive: false, missing: 'ignore' });

      const extracted = await timed(() => ZipArchive.extract({ source: zip.uri, destination: back.uri, collision: 'fail', maxByteCount: NO_LIMIT }));
      report.time('extract zip of 4.2 GB', extracted.ms, byteCount);
      report.check(id, 'extract', extracted.value?.byteCount === byteCount, large.byteCount, extracted.value?.byteCount ?? messageOf(extracted.error));
      if (extracted.value) {
        const hashed = await timed(() => files.hash({ source: outAt('large-extract/large.bin'), algorithm: 'sha-256' }));
        report.time('hash 4.2 GB', hashed.ms, byteCount);
        report.check(id, 'sha-256 after the round trip', hashed.value === large.sha256, large.sha256, hashed.value ?? messageOf(hashed.error));
      }
    } finally {
      // The zip stays for pull-and-verify.mjs; the 4.2 GB copies do not.
      await files.remove({ location: outAt('large-src'), recursive: true, missing: 'ignore' });
      await files.remove({ location: back, recursive: true, missing: 'ignore' });
    }
    report.throwIfFailed([id]);
  });
});
