#!/usr/bin/env node
// Copies the corpus to the example app's documents directory and empties corpus-out there.
//   node scripts/corpus/push.mjs --platform android --device <adb serial> [--bundle-id <id>]
//   node scripts/corpus/push.mjs --platform ios --device <udid|name> [--bundle-id <id>]
// Android: adb push to /data/local/tmp, then `run-as` copies it into files/ (needs a debuggable build).
// iOS: `devicectl device copy to` into the app data container (the app must be installed).
import { existsSync, linkSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { BUNDLE_ID, corpusRoot, DEVICE_CORPUS, DEVICE_OUT, filesRoot, manifestPath, parseArgs, run } from './common.mjs';

const args = parseArgs();
const platform = args.platform;
const device = args.device;
const bundleId = args['bundle-id'] ?? BUNDLE_ID;
if (!['android', 'ios'].includes(platform) || typeof device !== 'string') {
  console.error('usage: push.mjs --platform android|ios --device <serial|udid> [--bundle-id <id>]');
  process.exit(2);
}
if (!existsSync(manifestPath)) {
  console.error('No corpus: run `node scripts/corpus/build.mjs` first.');
  process.exit(1);
}
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const started = Date.now();

if (platform === 'android') pushAndroid();
else pushIos();
console.log(`Pushed ${manifest.files.length} files (${(manifest.summary.totalBytes / 1048576).toFixed(1)} MiB) in ${((Date.now() - started) / 1000).toFixed(0)} s.`);

function pushAndroid() {
  const adb = (...rest) => run('adb', ['-s', device, ...rest]);
  // One shell string for the device; every path in it is ASCII.
  const asApp = (script) => adb('shell', `run-as ${bundleId} sh -c '${script}'`);
  const staging = '/data/local/tmp/nitro-corpus';
  adb('shell', `rm -rf ${staging} && mkdir -p ${staging}`);
  console.log('adb push (about a minute for 230 MB over USB 2)…');
  adb('push', filesRoot, `${staging}/`);
  adb('push', manifestPath, `${staging}/manifest.json`);
  const emptyDirs = manifest.emptyDirs.map((dir) => `files/${DEVICE_CORPUS}/files/${dir}`).join(' ');
  asApp(
    `rm -rf files/${DEVICE_CORPUS} files/${DEVICE_OUT} && mkdir -p files/${DEVICE_CORPUS} files/${DEVICE_OUT} ` +
      `&& cp -r ${staging}/files ${staging}/manifest.json files/${DEVICE_CORPUS}/ && mkdir -p ${emptyDirs}`,
  );
  adb('shell', `rm -rf ${staging}`);
  const count = Number(asApp(`find files/${DEVICE_CORPUS}/files -type f | wc -l`).trim());
  if (count !== manifest.files.length) throw new Error(`the device has ${count} corpus files, the manifest lists ${manifest.files.length}`);
}

function pushIos() {
  // devicectl copies the content of `--source` into an existing `--destination`, and
  // `--remove-existing-content` empties it first. Documents always exists, so the whole
  // Documents tree of this test app is replaced by `corpus/` and an empty `corpus-out/`.
  const stage = join(corpusRoot, 'push-ios');
  rmSync(stage, { recursive: true, force: true });
  const tree = join(stage, DEVICE_CORPUS);
  linkTree(filesRoot, join(tree, 'files'));
  linkSync(manifestPath, join(tree, 'manifest.json'));
  for (const dir of manifest.emptyDirs) mkdirSync(join(tree, 'files', dir), { recursive: true });
  mkdirSync(join(stage, DEVICE_OUT));
  console.log('devicectl copy (a few minutes for 230 MB)…');
  run('xcrun', ['devicectl', 'device', 'copy', 'to', '--device', device, '--domain-type', 'appDataContainer', '--domain-identifier', bundleId, '--user', 'mobile', '--source', stage, '--destination', 'Documents', '--remove-existing-content', 'true']);
  const place = manifestPlace();
  rmSync(stage, { recursive: true, force: true });
  if (place !== 'ok') throw new Error(`Documents/${DEVICE_CORPUS}/manifest.json is not on the device (found: ${place})`);
}

/** Where manifest.json landed in the container: `ok`, `nested` (corpus/corpus/…) or `missing`. */
function manifestPlace() {
  const has = (subdirectory) => {
    const out = join(mkdtempSync(join(tmpdir(), 'nitro-corpus-')), 'files.json');
    const result = run('xcrun', ['devicectl', 'device', 'info', 'files', '--device', device, '--domain-type', 'appDataContainer', '--domain-identifier', bundleId, '--username', 'mobile', '--subdirectory', subdirectory, '--no-recurse', '--json-output', out, '--quiet'], { allowFailure: true });
    return result.status === 0 && existsSync(out) && readFileSync(out, 'utf8').includes('manifest.json');
  };
  if (has(`Documents/${DEVICE_CORPUS}/${DEVICE_CORPUS}`)) return 'nested';
  return has(`Documents/${DEVICE_CORPUS}`) ? 'ok' : 'missing';
}

function linkTree(source, target) {
  mkdirSync(target, { recursive: true });
  for (const entry of readdirSync(source, { withFileTypes: true })) {
    const from = join(source, entry.name);
    if (entry.isDirectory()) linkTree(from, join(target, entry.name));
    else if (entry.isFile()) linkSync(from, join(target, entry.name));
  }
}
