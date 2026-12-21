#!/usr/bin/env node
// Pulls Documents/corpus-out from the phone and checks what the phone wrote with tools that are
// not the packages under test (unzip -t, python zipfile, node sha-256). Writes
// .corpus/report-<platform>.md with every on-device and Mac-side check.
//   node scripts/corpus/pull-and-verify.mjs --platform android --device <adb serial> [--bundle-id <id>]
//   node scripts/corpus/pull-and-verify.mjs --platform ios --device <udid|name> [--bundle-id <id>]
//   node scripts/corpus/pull-and-verify.mjs --platform ios --from <local corpus-out>   (no phone)
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { BUNDLE_ID, corpusRoot, DEVICE_OUT, manifestPath, parseArgs, run, sha256File } from './common.mjs';

const args = parseArgs();
const platform = args.platform;
const bundleId = args['bundle-id'] ?? BUNDLE_ID;
if (!['android', 'ios'].includes(platform) || (typeof args.device !== 'string' && typeof args.from !== 'string')) {
  console.error('usage: pull-and-verify.mjs --platform android|ios (--device <serial|udid> | --from <dir>) [--bundle-id <id>]');
  process.exit(2);
}
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const zipsPy = join(dirname(fileURLToPath(import.meta.url)), 'zips.py');
const started = Date.now();

/** Rows of the report: on-device records first, then the Mac-side checks. */
const rows = [];
const add = (suite, caseId, check, status, expected, actual, note) => rows.push({ suite, case: caseId, check, status, expected, actual, note });
const checkRow = (suite, caseId, check, condition, expected, actual, note) => add(suite, caseId, check, condition ? 'pass' : 'fail', expected, actual, note);
const nfc = (text) => text.normalize('NFC');

const out = typeof args.from === 'string' ? args.from : pull();
const hostDevice = typeof args.device === 'string' ? deviceDetails() : { note: `local directory ${args.from}` };
const pullSeconds = (Date.now() - started) / 1000;

const phoneReport = readPhoneReport();
verifyCreatedZips();
await verifyExtractTrees();
await verifyGenerated();
verifyLeftovers();
writeReport();

function pull() {
  const target = join(corpusRoot, `pulled-${platform}`);
  rmSync(target, { recursive: true, force: true });
  mkdirSync(target, { recursive: true });
  console.log(`Pulling Documents/${DEVICE_OUT}…`);
  if (platform === 'android') {
    // tar keeps names byte for byte; `run-as` needs a debuggable build. Python unpacks it: the
    // macOS tar turns AppleDouble `._` files (from ditto ZIPs) into metadata and drops them.
    const untar = "import sys, tarfile; tarfile.open(fileobj=sys.stdin.buffer, mode='r|').extractall(sys.argv[1], filter='tar')";
    run('sh', ['-c', `adb -s '${args.device}' exec-out run-as ${bundleId} sh -c 'cd files && tar cf - ${DEVICE_OUT}' | python3 -c "${untar}" '${target}'`]);
  } else {
    run('xcrun', ['devicectl', 'device', 'copy', 'from', '--device', args.device, '--domain-type', 'appDataContainer', '--domain-identifier', bundleId, '--user', 'mobile', '--source', `Documents/${DEVICE_OUT}`, '--destination', target]);
  }
  // devicectl may copy the folder or only its content; the report file marks the root either way.
  const report = findFile(target, 'corpus-report.json');
  return report ? dirname(report) : join(target, DEVICE_OUT);
}

function findFile(root, name) {
  if (!existsSync(root)) return undefined;
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const path = join(root, entry.name);
    if (entry.isFile() && entry.name === name) return path;
  }
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const found = findFile(join(root, entry.name), name);
    if (found) return found;
  }
  return undefined;
}

function deviceDetails() {
  if (platform === 'android') {
    const prop = (key) => run('adb', ['-s', args.device, 'shell', 'getprop', key]).trim();
    const pkg = run('adb', ['-s', args.device, 'shell', 'dumpsys', 'package', bundleId], { allowFailure: true }).stdout ?? '';
    return {
      device: `${prop('ro.product.manufacturer')} ${prop('ro.product.model')} (${args.device})`,
      os: `Android ${prop('ro.build.version.release')} (API ${prop('ro.build.version.sdk')})`,
      app: `${pkg.match(/versionName=(\S+)/)?.[1] ?? '?'}${/DEBUGGABLE/.test(pkg) ? ', debuggable' : ''}`,
    };
  }
  const json = join(mkdtempSync(join(tmpdir(), 'nitro-corpus-')), 'details.json');
  run('xcrun', ['devicectl', 'device', 'info', 'details', '--device', args.device, '--json-output', json, '--quiet'], { allowFailure: true });
  const details = existsSync(json) ? JSON.parse(readFileSync(json, 'utf8')).result ?? {} : {};
  return {
    device: `${details.deviceProperties?.name ?? args.device} (${details.hardwareProperties?.marketingName ?? details.hardwareProperties?.productType ?? '?'})`,
    os: `iOS ${details.deviceProperties?.osVersionNumber ?? '?'} (${details.deviceProperties?.osBuildUpdate ?? '?'})`,
  };
}

function readPhoneReport() {
  const path = join(out, 'corpus-report.json');
  if (!existsSync(path)) {
    add('pull', 'corpus-report.json', 'present', 'fail', 'file', 'missing', 'the harness did not run or could not save');
    return { suites: {} };
  }
  const report = JSON.parse(readFileSync(path, 'utf8'));
  for (const [suite, { records }] of Object.entries(report.suites)) {
    for (const record of records) add(suite, record.case, record.check, record.status, record.expected, record.actual, record.note);
  }
  return report;
}

function inspectZip(path) {
  return JSON.parse(run('python3', [zipsPy, 'inspect', path]));
}

function verifyCreatedZips() {
  const suite = 'compress (Mac)';
  const cases = [...manifest.created];
  const large = manifest.generators.find((generator) => generator.large);
  if (large) cases.push({ id: large.id, large });
  for (const item of cases) {
    const id = `created ${item.id}`;
    const path = join(out, 'created', `${item.id}.zip`);
    if (!existsSync(path)) {
      add(suite, id, 'zip pulled', item.large ? 'skipped' : 'fail', 'file', 'missing', item.large ? 'large test skipped or failed on the phone' : undefined);
      continue;
    }
    const tested = run('unzip', ['-tq', path], { allowFailure: true });
    const said = (tested.stdout + tested.stderr).trim().split('\n').slice(-2).join(' ');
    // unzip exits 1 with "zipfile is empty" for a valid archive without entries.
    const ok = tested.status === 0 || (item.entryCount === 0 && /zipfile is empty/.test(said));
    checkRow(suite, id, 'unzip -t', ok, 'exit 0', `exit ${tested.status} ${said.replace(path, '<zip>')}`);
    const zip = inspectZip(path);
    if (!zip.ok) {
      add(suite, id, 'python zipfile', 'fail', 'opens', zip.error);
      continue;
    }
    if (item.large) {
      const [entry] = zip.entries;
      checkRow(suite, id, 'one entry', zip.entries.length === 1, 1, zip.entries.length);
      checkRow(suite, id, 'size', String(entry?.size) === item.large.byteCount, item.large.byteCount, entry?.size);
      checkRow(suite, id, 'sha-256 of the entry', entry?.sha256 === item.large.sha256, item.large.sha256, entry?.sha256 ?? entry?.readError);
      continue;
    }
    checkRow(suite, id, 'entry count', zip.entries.length === item.entryCount, item.entryCount, zip.entries.length);
    const byName = new Map(zip.entries.map((entry) => [entry.utf8, entry]));
    const byNfc = new Map(zip.entries.map((entry) => [nfc(entry.utf8), entry]));
    const problems = [];
    for (const wanted of item.entries) {
      const entry = byName.get(wanted.name) ?? byNfc.get(nfc(wanted.name));
      if (!entry) {
        problems.push(`${wanted.name}: missing`);
        continue;
      }
      if (entry.utf8 !== wanted.name) add(suite, id, `name spelling ${wanted.name}`, 'observe', escape(wanted.name), escape(entry.utf8), 'other Unicode normalization than the file');
      if (entry.isDirectory !== wanted.isDirectory) problems.push(`${wanted.name}: isDirectory ${entry.isDirectory}`);
      if (entry.size !== wanted.size || entry.crc32 !== wanted.crc32) problems.push(`${wanted.name}: size ${entry.size} crc ${entry.crc32}, expected ${wanted.size} ${wanted.crc32}`);
      if (wanted.sha256 && entry.sha256 !== wanted.sha256) problems.push(`${wanted.name}: sha-256 ${entry.sha256 ?? entry.readError}`);
      if (/[^\x20-\x7e]/.test(wanted.name) && !entry.flagUtf8) problems.push(`${wanted.name}: UTF-8 flag not set`);
    }
    const wantedNames = new Set(item.entries.map((entry) => nfc(entry.name)));
    for (const entry of zip.entries) if (!wantedNames.has(nfc(entry.utf8))) problems.push(`${entry.utf8}: not in the source`);
    checkRow(suite, id, 'entries (name, size, crc, sha-256, directory, UTF-8 flag)', problems.length === 0, `${item.entries.length} entries`, problems.slice(0, 20));
  }
}

/** Every file and directory below `root`, hidden ones too, as paths relative to it. */
function walk(root) {
  const items = [];
  const visit = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      items.push({ path: relative(root, path), kind: entry.isDirectory() ? 'directory' : entry.isSymbolicLink() ? 'link' : 'file', full: path });
      if (entry.isDirectory()) visit(path);
    }
  };
  if (existsSync(root)) visit(root);
  return items;
}

async function verifyExtractTrees() {
  const suite = 'compress (Mac)';
  for (const zip of manifest.zips) {
    const root = join(out, 'extract', zip.id);
    const id = `extract ${zip.id}`;
    const items = walk(root);
    // Same rule as forPlatform() on the phone: a platform entry replaces the shared one.
    const spec = zip.error?.[platform] ?? zip.error ?? { code: null };
    if (spec.observe) {
      add(suite, id, 'tree', 'observe', undefined, items.map((item) => item.path).slice(0, 10), spec.note);
      continue;
    }
    if (spec.code) {
      checkRow(suite, id, 'nothing written (hidden files included)', items.length === 0, 'none', items.map((item) => item.path).slice(0, 10));
      continue;
    }
    if (zip.sampled) {
      add(suite, id, 'tree', 'skipped', undefined, undefined, 'removed on the phone after its own check');
      continue;
    }
    const lower = (zip.files ?? []).map((file) => nfc(file.path).toLowerCase());
    if (new Set(lower).size !== lower.length) {
      add(suite, id, 'tree', 'skipped', undefined, undefined, "names differ only in case; the Mac's disk keeps one (the phone checks both)");
      continue;
    }
    if (!existsSync(root)) {
      add(suite, id, 'tree pulled', 'fail', 'directory', 'missing');
      continue;
    }
    const files = new Map(items.filter((item) => item.kind === 'file').map((item) => [nfc(item.path), item]));
    const problems = [];
    const notPulled = [];
    for (const wanted of zip.files ?? []) {
      const item = files.get(nfc(wanted.path));
      files.delete(nfc(wanted.path));
      if (!item && platform === 'ios' && /(^|\/)\._[^/]*$/.test(wanted.path)) {
        notPulled.push(wanted.path);
        continue;
      }
      if (!item) {
        problems.push(`${wanted.path}: missing`);
        continue;
      }
      const size = lstatSync(item.full).size;
      if (String(size) !== wanted.byteCount) problems.push(`${wanted.path}: ${size} bytes, expected ${wanted.byteCount}`);
      if (wanted.sha256 && (await sha256File(item.full)) !== wanted.sha256) problems.push(`${wanted.path}: sha-256 differs`);
    }
    const dirs = new Set(items.filter((item) => item.kind === 'directory').map((item) => nfc(item.path)));
    for (const dir of zip.dirs ?? []) if (!dirs.has(nfc(dir))) problems.push(`${dir}/: missing directory`);
    // The phone extracts nested.zip's inner archive next to it.
    const extra = [...files.keys()].filter((path) => !(zip.inner && path.startsWith('inner-extracted/')));
    for (const path of extra) problems.push(`${path}: not in the archive`);
    for (const item of items.filter((entry) => entry.kind === 'link')) problems.push(`${item.path}: symbolic link`);
    checkRow(suite, id, 'tree (hidden files included)', problems.length === 0, `${zip.files?.length ?? 0} files, ${zip.dirs?.length ?? 0} directories`, problems.slice(0, 20));
    if (notPulled.length) {
      // devicectl copy drops AppleDouble `._` files on the way to the Mac; the phone stats and
      // hashes every expected file, these included.
      const phone = rows.find((row) => row.suite === 'compress' && row.case === zip.id && row.check === 'files and directories');
      add(suite, id, `${notPulled.length} AppleDouble ._ files`, phone?.status ?? 'fail', 'checked on the phone', phone ? `phone check: ${phone.status}` : 'no phone check', 'devicectl does not copy ._ files');
    }
  }
}

async function verifyGenerated() {
  for (const generator of manifest.generators.filter((item) => !item.large)) {
    const path = join(out, 'generated', `${generator.id}.bin`);
    const sha = existsSync(path) ? await sha256File(path) : 'missing';
    checkRow('files (Mac)', `generated ${generator.id}`, 'sha-256 on the Mac', sha === generator.sha256, generator.sha256, sha);
  }
}

function verifyLeftovers() {
  const leftovers = walk(out).filter((item) => /(^|\/)\.nitro-(zip|filetoolkit)-[^/]*\.tmp$/.test(item.path));
  checkRow('files + compress (Mac)', 'corpus-out', 'no staging leftovers (.nitro-*.tmp)', leftovers.length === 0, [], leftovers.map((item) => item.path).slice(0, 20));
}

function cell(value) {
  if (value === undefined) return '';
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  const short = text.length > 300 ? `${text.slice(0, 300)}…` : text;
  // U+0000 as ␀ keeps the report a text file for grep and editors.
  return short.replace(/\|/g, '\\|').replace(/\n/g, '⏎').replace(/\0/g, '␀');
}

function writeReport() {
  const device = phoneReport.device ?? {};
  const counts = {};
  for (const row of rows) {
    counts[row.suite] ??= { pass: 0, fail: 0, observe: 0, skipped: 0 };
    counts[row.suite][row.status] = (counts[row.suite][row.status] ?? 0) + 1;
  }
  const timings = Object.values(phoneReport.suites).flatMap((suite) => suite.timings ?? []);
  const failed = rows.filter((row) => row.status === 'fail');
  const table = (list) => [
    '| package | case | check | expected | actual | result |',
    '| --- | --- | --- | --- | --- | --- |',
    ...list.map((row) => `| ${cell(row.suite)} | ${cell(row.case)} | ${cell(row.check)}${row.note ? ` (${cell(row.note)})` : ''} | ${cell(row.expected)} | ${cell(row.actual)} | ${row.status} |`),
  ];
  const lines = [
    `# Real-world corpus report: ${platform}`,
    '',
    `- Device: ${hostDevice.device ?? hostDevice.note ?? '?'}`,
    `- OS: ${hostDevice.os ?? `${device.os ?? '?'} ${device.version ?? ''}`}`,
    `- App: ${hostDevice.app ?? ''} build type ${device.buildType ?? '?'}, Hermes ${device.hermes ?? '?'}`,
    `- Corpus: built ${manifest.createdAt}, ${manifest.files.length} files, ${(manifest.summary.totalBytes / 1048576).toFixed(1)} MiB${manifest.large ? ', with --large' : ''}`,
    `- Pull ${pullSeconds.toFixed(0)} s, verification ${((Date.now() - started) / 1000 - pullSeconds).toFixed(0)} s`,
    '',
    '## Summary',
    '',
    '| package | pass | fail | observe | skipped |',
    '| --- | --- | --- | --- | --- |',
    ...Object.entries(counts).map(([suite, c]) => `| ${suite} | ${c.pass} | ${c.fail} | ${c.observe} | ${c.skipped} |`),
    '',
    `## Failures (${failed.length})`,
    '',
    ...(failed.length ? table(failed) : ['None.']),
    '',
    '## Timings (on the phone)',
    '',
    '| package | operation | ms | bytes | MiB/s |',
    '| --- | --- | --- | --- | --- |',
    ...timings.map((t) => `| ${t.suite} | ${cell(t.name)} | ${t.ms} | ${t.byteCount ?? ''} | ${t.mibPerSecond ?? ''} |`),
    '',
    '## Every check',
    '',
    ...table(rows),
    '',
  ];
  const target = join(corpusRoot, `report-${platform}.md`);
  writeFileSync(target, lines.join('\n'));
  console.log(`${rows.length} checks: ${failed.length} failed. Report: ${target}`);
  process.exitCode = failed.length ? 1 : 0;
}
