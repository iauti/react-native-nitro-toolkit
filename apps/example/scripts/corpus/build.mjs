#!/usr/bin/env node
// Builds the real-world test corpus in apps/example/.corpus/files and its oracle .corpus/manifest.json.
//
//   node scripts/corpus/build.mjs [--large] [--force] [--server-url http://192.168.1.20:8099]
//                                 [--cookie-domain-base 192.168.1.20.nip.io] [--manual-share]
//
// Expected values come from ffprobe, exiftool, python's zipfile and the files themselves, never
// from the packages under test. Generated files are kept between runs; the manifest is rebuilt
// every run. --force regenerates the files.
import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  symlinkSync,
  truncateSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, extname, join, relative } from 'node:path';
import { crc32 } from 'node:zlib';

import {
  corpusRoot,
  filesRoot,
  forEachPatternBlock,
  manifestPath,
  parseArgs,
  PATTERN,
  patternSha256,
  run,
  sha256File,
} from './common.mjs';

const args = parseArgs();
const LARGE = Boolean(args.large);
const FORCE = Boolean(args.force);
const serverUrl = String(args['server-url'] ?? 'http://localhost:8099').replace(/\/$/, '');
const work = join(corpusRoot, 'work');
const zipsPy = join(dirname(new URL(import.meta.url).pathname), 'zips.py');
const notGenerated = [];

const hasTool = (tool) => run('sh', ['-c', `command -v ${tool}`], { allowFailure: true }).status === 0;
for (const tool of ['ffmpeg', 'ffprobe', 'exiftool', 'python3', 'zip', 'ditto', '7zz']) {
  if (!hasTool(tool)) throw new Error(`${tool} is missing (brew install ffmpeg exiftool sevenzip)`);
}

if (FORCE) rmSync(corpusRoot, { recursive: true, force: true });
mkdirSync(filesRoot, { recursive: true });
mkdirSync(join(work, 'tmp'), { recursive: true });

const out = (rel) => join(filesRoot, rel);

let tmpCount = 0;
/** Runs `build(tmpPath)` unless the file exists, then moves the result into place. */
function make(rel, build) {
  const target = out(rel);
  if (existsSync(target)) return target;
  mkdirSync(dirname(target), { recursive: true });
  // The extension tells ffmpeg and sips the format.
  const tmp = join(work, 'tmp', `${process.pid}-${tmpCount++}${extname(rel)}`);
  build(tmp);
  renameSync(tmp, target);
  return target;
}

const ff = (...ffArgs) => run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...ffArgs]);
const video = (size, rate, seconds) => ['-f', 'lavfi', '-i', `testsrc2=s=${size}:r=${rate}:d=${seconds}`];
const tone = (seconds, rate = 48000) => ['-f', 'lavfi', '-i', `sine=f=440:r=${rate}:d=${seconds}`];
const exif = (path, ...tagArgs) => run('exiftool', ['-q', '-overwrite_original', '-n', ...tagArgs, path]);

// ---------------------------------------------------------------- photos

const PLACES = {
  paris: { lat: 48.85837, lon: 2.294481, alt: 35.5 },
  sydney: { lat: -33.856784, lon: 151.215297, alt: 5 },
  newYork: { lat: 40.689247, lon: -74.044502, alt: 10 },
  deadSea: { lat: 31.559, lon: 35.4732, alt: -430 },
  rio: { lat: -22.951916, lon: -43.210487, alt: 700 },
  tokyo: { lat: 35.6895, lon: 139.6917, alt: 40 },
};
const gpsTags = ({ lat, lon, alt }) => [
  `-GPSLatitude=${Math.abs(lat)}`,
  `-GPSLatitudeRef=${lat < 0 ? 'S' : 'N'}`,
  `-GPSLongitude=${Math.abs(lon)}`,
  `-GPSLongitudeRef=${lon < 0 ? 'W' : 'E'}`,
  `-GPSAltitude=${Math.abs(alt)}`,
  `-GPSAltitudeRef=${alt < 0 ? 1 : 0}`,
];

const baseJpeg = join(work, 'base-640x480.jpg');
if (!existsSync(baseJpeg)) ff(...video('640x480', 1, 1), '-frames:v', '1', '-q:v', '3', baseJpeg);

const exifPhotos = [
  ['jpeg-exif-o1-paris.jpg', 1, PLACES.paris, '+02:00', 'Apple', 'iPhone 15 Pro', '17.4.1'],
  ['jpeg-exif-o3-sydney.jpg', 3, PLACES.sydney, '+10:00', 'Google', 'Pixel 8', 'HDR+ 1.0'],
  ['jpeg-exif-o6-newyork.jpg', 6, PLACES.newYork, '-04:00', 'samsung', 'SM-S918B', 'S918BXXU1AWBD'],
  ['jpeg-exif-o8-deadsea.jpg', 8, PLACES.deadSea, '+03:00', 'vivo', 'V2419', 'PD2419_A_14.0'],
  // No OffsetTimeOriginal: the time is read in the device's time zone.
  ['jpeg-exif-o1-rio-no-offset.jpg', 1, PLACES.rio, undefined, 'motorola', 'moto g54', undefined],
];
for (const [name, orientation, place, offset, makeTag, model, software] of exifPhotos) {
  make(`media/photos/${name}`, (tmp) => {
    cpSync(baseJpeg, tmp);
    exif(
      tmp,
      `-Orientation=${orientation}`,
      '-DateTimeOriginal=2024:05:01 10:30:00',
      ...(offset ? [`-OffsetTimeOriginal=${offset}`] : []),
      ...gpsTags(place),
      `-Make=${makeTag}`,
      `-Model=${model}`,
      ...(software ? [`-Software=${software}`] : []),
      '-Artist=Corpus Builder',
    );
  });
}
for (const orientation of [2, 4, 5, 7]) {
  make(`media/photos/jpeg-mirrored-o${orientation}.jpg`, (tmp) => {
    cpSync(baseJpeg, tmp);
    exif(tmp, `-Orientation=${orientation}`);
  });
}
make('media/photos/jpeg-no-exif.jpg', (tmp) => {
  cpSync(baseJpeg, tmp);
  exif(tmp, '-all=');
});
// Unicode, space, percent and hash in the name: the URI of this file needs escapes.
make('media/photos/Café 100% #1 ünï.jpg', (tmp) => cpSync(out('media/photos/jpeg-exif-o1-paris.jpg'), tmp));
if (hasTool('jpegtran')) {
  make('media/photos/jpeg-progressive.jpg', (tmp) =>
    run('jpegtran', ['-progressive', '-copy', 'all', '-outfile', tmp, out('media/photos/jpeg-exif-o6-newyork.jpg')]),
  );
} else {
  notGenerated.push({ id: 'jpeg-progressive.jpg', reason: 'jpegtran is missing (brew install jpeg-turbo)' });
}
make('media/photos/jpeg-12mp-o6.jpg', (tmp) => {
  ff(...video('4032x3024', 1, 1), '-frames:v', '1', '-q:v', '2', '-f', 'mjpeg', tmp);
  exif(tmp, '-Orientation=6', '-DateTimeOriginal=2023:12:24 18:05:09', '-OffsetTimeOriginal=+01:00',
    ...gpsTags(PLACES.paris), '-Make=Apple', '-Model=iPhone 13 mini', '-Software=17.2');
});
make('media/photos/jpeg-truncated.jpg', (tmp) => {
  const bytes = readFileSync(out('media/photos/jpeg-exif-o1-paris.jpg'));
  writeFileSync(tmp, bytes.subarray(0, Math.floor(bytes.length * 0.6)));
});
make('media/photos/empty.jpg', (tmp) => writeFileSync(tmp, ''));
make('media/photos/text-named.jpg', (tmp) => writeFileSync(tmp, 'This is plain text with a .jpg name.\n'));
make('media/photos/heic-gps.heic', (tmp) => {
  const png = join(work, 'heic-source.png');
  ff(...video('1024x768', 1, 1), '-frames:v', '1', png);
  run('sips', ['-s', 'format', 'heic', png, '--out', tmp]);
  exif(tmp, '-DateTimeOriginal=2024:05:01 10:30:00', '-OffsetTimeOriginal=+09:00', ...gpsTags(PLACES.tokyo),
    '-Make=Apple', '-Model=iPhone 15 Pro', '-Software=17.4.1');
});
make('media/photos/png-320x200.png', (tmp) => ff(...video('320x200', 1, 1), '-frames:v', '1', '-f', 'image2', '-c:v', 'png', tmp));
if (hasTool('cwebp')) {
  make('media/photos/webp-320x200.webp', (tmp) => run('cwebp', ['-quiet', '-q', '80', out('media/photos/png-320x200.png'), '-o', tmp]));
} else {
  notGenerated.push({ id: 'webp-320x200.webp', reason: 'cwebp is missing (brew install webp); ffmpeg has no WebP encoder here' });
}
make('media/photos/gif-animated.gif', (tmp) => ff(...video('160x120', 10, 1), '-f', 'gif', tmp));

// ---------------------------------------------------------------- video

const iphoneKeys = (place, date) => [
  '-movflags', 'use_metadata_tags',
  '-metadata', `com.apple.quicktime.creationdate=${date}`,
  '-metadata', `com.apple.quicktime.location.ISO6709=${iso6709(place)}`,
  '-metadata', 'com.apple.quicktime.make=Apple',
  '-metadata', 'com.apple.quicktime.model=iPhone 15 Pro',
  '-metadata', 'com.apple.quicktime.software=17.4.1',
];
function iso6709({ lat, lon, alt }) {
  const sign = (value, width) => `${value < 0 ? '-' : '+'}${Math.abs(value).toFixed(4).padStart(width + 5, '0')}`;
  return `${sign(lat, 2)}${sign(lon, 3)}${alt < 0 ? '-' : '+'}${Math.abs(alt).toFixed(3).padStart(7, '0')}/`;
}

const hevcBase = join(work, 'hevc-base.mov');
if (!existsSync(hevcBase)) {
  ff(...video('1280x720', 30, 2), ...tone(2), '-c:v', 'libx265', '-x265-params', 'log-level=error', '-tag:v', 'hvc1',
    '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-ac', '2', '-shortest', hevcBase);
}
const rotations = [
  [0, PLACES.paris, '2024-05-01T12:30:00+0200'],
  [90, PLACES.sydney, '2024-06-15T08:00:05+1000'],
  [180, PLACES.newYork, '2024-07-04T21:15:30-0400'],
  [270, PLACES.rio, '2024-02-10T16:45:00-0300'],
];
for (const [clockwise, place, date] of rotations) {
  // ffmpeg's display_rotation is counter-clockwise; iPhones store a clockwise matrix for portrait.
  make(`media/video/mov-hevc-rot${clockwise}.mov`, (tmp) =>
    ff('-display_rotation:v:0', String(-clockwise), '-i', hevcBase, '-c', 'copy', ...iphoneKeys(place, date), '-f', 'mov', tmp),
  );
}
make('media/video/mov-h264-udta-location.mov', (tmp) =>
  ff(...video('640x360', 25, 2), ...tone(2), '-c:v', 'libx264', '-c:a', 'aac', '-shortest',
    '-metadata', 'location=+35.6895+139.6917/',
    '-metadata', 'creation_time=2022-11-03T07:20:00Z', '-f', 'mov', tmp),
);
const h264Clip = (extra) => [...video('1920x1080', 30, 3), ...tone(3, 44100), '-c:v', 'libx264', '-preset', 'veryfast',
  '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-ac', '2', '-shortest',
  '-metadata', 'title=Corpus H.264 clip', '-metadata', 'artist=Corpus Builder', '-metadata', 'album=Real World',
  '-metadata', 'creation_time=2023-08-15T18:45:00Z', ...extra];
make('media/video/mp4-h264-aac-faststart.mp4', (tmp) => ff(...h264Clip(['-movflags', '+faststart', '-f', 'mp4', tmp])));
make('media/video/mp4-h264-moov-at-end.mp4', (tmp) => ff(...h264Clip(['-f', 'mp4', tmp])));
make('media/video/mp4-fragmented.mp4', (tmp) =>
  ff(...h264Clip(['-movflags', 'frag_keyframe+empty_moov+default_base_moof', '-f', 'mp4', tmp])),
);
make('media/video/mp4-vfr.mp4', (tmp) =>
  ff(...video('640x360', 30, 3), ...tone(3), '-vf', "select='not(mod(n\\,3))+not(mod(n\\,5))'", '-fps_mode', 'vfr',
    '-c:v', 'libx264', '-c:a', 'aac', '-shortest', '-f', 'mp4', tmp),
);
make('media/video/mp4-4k-tiny.mp4', (tmp) =>
  ff(...video('3840x2160', 30, 0.2), ...tone(0.2), '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-shortest', '-f', 'mp4', tmp),
);
const hdr = (transfer) => [...video('1280x720', 30, 1), ...tone(1), '-c:v', 'libx265',
  '-x265-params', `log-level=error:colorprim=bt2020:transfer=${transfer}:colormatrix=bt2020nc`,
  '-pix_fmt', 'yuv420p10le', '-color_primaries', 'bt2020', '-color_trc', transfer, '-colorspace', 'bt2020nc',
  '-tag:v', 'hvc1', '-c:a', 'aac', '-shortest'];
make('media/video/mov-hevc-10bit-hlg.mov', (tmp) => ff(...hdr('arib-std-b67'), '-f', 'mov', tmp));
make('media/video/mp4-hevc-10bit-pq.mp4', (tmp) => ff(...hdr('smpte2084'), '-f', 'mp4', tmp));
make('media/video/mp4-video-only.mp4', (tmp) => ff(...video('640x480', 24, 2), '-c:v', 'libx264', '-f', 'mp4', tmp));
make('media/video/mp4-audio-mono.mp4', (tmp) =>
  ff(...video('640x360', 30, 2), ...tone(2), '-c:v', 'libx264', '-c:a', 'aac', '-ac', '1', '-shortest', '-f', 'mp4', tmp),
);
make('media/video/mp4-audio-5.1.mp4', (tmp) =>
  ff(...video('640x360', 30, 2), ...tone(2), '-c:v', 'libx264', '-c:a', 'aac', '-ac', '6', '-shortest', '-f', 'mp4', tmp),
);
make('media/video/mkv-h264-aac.mkv', (tmp) =>
  ff(...video('854x480', 25, 2), ...tone(2), '-c:v', 'libx264', '-c:a', 'aac', '-shortest', '-f', 'matroska', tmp),
);
make('media/video/webm-vp9-opus.webm', (tmp) =>
  ff(...video('640x360', 30, 2), ...tone(2), '-c:v', 'libvpx-vp9', '-b:v', '300k', '-deadline', 'realtime',
    '-c:a', 'libopus', '-shortest', '-f', 'webm', tmp),
);
make('media/video/avi-mpeg4-mp3.avi', (tmp) =>
  ff(...video('640x480', 25, 2), ...tone(2, 44100), '-c:v', 'mpeg4', '-c:a', 'libmp3lame', '-shortest', '-f', 'avi', tmp),
);
make('media/video/mp4-truncated-moov.mp4', (tmp) => {
  cpSync(out('media/video/mp4-h264-moov-at-end.mp4'), tmp);
  const moov = topLevelBoxes(tmp).find((box) => box.type === 'moov');
  truncateSync(tmp, moov.offset + Math.floor(moov.size / 2));
});
make('media/video/empty.mp4', (tmp) => writeFileSync(tmp, ''));

/** Top-level ISO BMFF boxes, read with plain size fields (32-bit or 64-bit). */
function topLevelBoxes(path) {
  const bytes = readFileSync(path);
  const boxes = [];
  for (let at = 0; at + 8 <= bytes.length;) {
    let size = bytes.readUInt32BE(at);
    if (size === 1) size = Number(bytes.readBigUInt64BE(at + 8));
    if (size === 0) size = bytes.length - at;
    boxes.push({ type: bytes.toString('latin1', at + 4, at + 8), offset: at, size });
    at += size;
  }
  return boxes;
}

// ---------------------------------------------------------------- audio

const tags = ['-metadata', 'title=Corpus Song', '-metadata', 'artist=Corpus Builder', '-metadata', 'album=Real World',
  '-metadata', 'date=2021'];
make('media/audio/m4a-aac-itunes.m4a', (tmp) => ff(...tone(3, 44100), '-c:a', 'aac', '-ac', '2', ...tags, '-f', 'ipod', tmp));
make('media/audio/m4a-alac.m4a', (tmp) => ff(...tone(2, 44100), '-c:a', 'alac', '-ac', '2', ...tags, '-f', 'ipod', tmp));
make('media/audio/mp3-id3v2.mp3', (tmp) =>
  ff(...tone(3, 44100), '-c:a', 'libmp3lame', '-b:a', '128k', '-ac', '2', '-id3v2_version', '3', ...tags, '-f', 'mp3', tmp),
);
make('media/audio/mp3-no-tags.mp3', (tmp) =>
  ff(...tone(3, 44100), '-c:a', 'libmp3lame', '-b:a', '128k', '-ac', '2', '-map_metadata', '-1', '-id3v2_version', '0',
    '-fflags', '+bitexact', '-flags:a', '+bitexact', '-f', 'mp3', tmp),
);
make('media/audio/wav-pcm.wav', (tmp) =>
  ff(...tone(2), '-c:a', 'pcm_s16le', '-ac', '2', '-map_metadata', '-1', '-fflags', '+bitexact', '-f', 'wav', tmp),
);
make('media/audio/flac-vorbis-comments.flac', (tmp) => ff(...tone(2, 44100), '-c:a', 'flac', '-ac', '2', ...tags, '-f', 'flac', tmp));
make('media/audio/ogg-opus.ogg', (tmp) => ff(...tone(2), '-c:a', 'libopus', '-ac', '2', ...tags, '-f', 'ogg', tmp));
make('media/audio/aiff-pcm.aiff', (tmp) =>
  ff(...tone(2, 44100), '-c:a', 'pcm_s16be', '-ac', '2', '-map_metadata', '-1', '-fflags', '+bitexact', '-f', 'aiff', tmp),
);

// ---------------------------------------------------------------- plain files

const NAMES = [
  'café-NFC.txt'.normalize('NFC'),
  'café-NFD.txt'.normalize('NFD'),
  '📷 photo 🎉.txt',
  '  spaces  around  .txt',
  '100% done #1 ?.txt',
  '日本語のファイル.txt',
  'ملف عربي.txt',
  'Ελληνικά & ünïcödé.txt',
  `${'long-name-'.repeat(24)}end.txt`, // 247 bytes, near the 255-byte limit
];
for (const name of NAMES) make(`names/${name}`, (tmp) => writeFileSync(tmp, `file named ${name}\n`));
const deepDir = Array.from({ length: 20 }, (_, i) => `d${String(i + 1).padStart(2, '0')}`).join('/');
make(`deep/${deepDir}/leaf.txt`, (tmp) => writeFileSync(tmp, 'twenty folders down\n'));
make('deep/d01/d02/d03/d04/d05/middle.txt', (tmp) => writeFileSync(tmp, 'five folders down\n'));
make('empty-tree/empty-file.txt', (tmp) => writeFileSync(tmp, ''));
const EMPTY_DIRS = ['empty-tree/empty-folder', 'empty-tree/sub/also-empty'];
for (const dir of EMPTY_DIRS) mkdirSync(out(dir), { recursive: true });
const MANY_COUNT = 2000;
if (!existsSync(out(`many/f${String(MANY_COUNT - 1).padStart(4, '0')}.txt`))) {
  mkdirSync(out('many'), { recursive: true });
  for (let i = 0; i < MANY_COUNT; i++) writeFileSync(out(`many/f${String(i).padStart(4, '0')}.txt`), `file ${i}\n`);
  writeFileSync(out('many/.hidden'), 'hidden files are not listed\n');
}
const PATTERN_200M = 200n * 1024n * 1024n;
make('big/pattern-200m.bin', (tmp) => {
  const chunks = [];
  forEachPatternBlock(PATTERN_200M, (chunk) => chunks.push(Buffer.from(chunk)));
  writeFileSync(tmp, Buffer.concat(chunks));
});

const UTF8_TEXT = 'Hello, мир! こんにちは 👋🏽 e\u0301 𝄞 — tab\tend\n'.repeat(20);
const TEXT_FILES = [
  ['text/utf8.txt', Buffer.from(UTF8_TEXT, 'utf8')],
  ['text/utf8-bom.txt', Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(UTF8_TEXT, 'utf8')])],
  ['text/utf16le-bom.txt', Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(UTF8_TEXT, 'utf16le')])],
  ['text/utf16be.txt', Buffer.from(UTF8_TEXT, 'utf16le').swap16()],
  ['text/latin1-not-utf8.txt', Buffer.from('café crème brûlée\n', 'latin1')],
  ['text/crlf.txt', Buffer.from('line one\r\nline two\r\n', 'utf8')],
  ['text/utf16-odd-length.txt', Buffer.from([0x41, 0x00, 0x42])],
  // U+0000 inside text: readText returns it and does not end the string there.
  ['text/utf8-nul.txt', Buffer.from('before\u0000after\n', 'utf8')],
];
for (const [rel, bytes] of TEXT_FILES) make(rel, (tmp) => writeFileSync(tmp, bytes));

// ---------------------------------------------------------------- zip inputs

const zipSrc = join(work, 'zip-src', 'mixed');
if (!existsSync(zipSrc)) {
  const put = (rel, data) => {
    mkdirSync(dirname(join(zipSrc, rel)), { recursive: true });
    writeFileSync(join(zipSrc, rel), data);
  };
  put('readme.txt', 'A tree for the archive tools.\n');
  put('photo.jpg', readFileSync(baseJpeg));
  put('docs/report.txt', 'quarterly numbers\n'.repeat(500));
  put('docs/café.txt'.normalize('NFC'), 'accent\n');
  put('docs/📷 emoji.txt', 'emoji\n');
  put('nested/a/b/c.txt', 'deep\n');
  put('empty.txt', '');
  const data = [];
  forEachPatternBlock(65536n, (chunk) => data.push(Buffer.from(chunk)));
  put('data.bin', Buffer.concat(data));
  mkdirSync(join(zipSrc, 'empty-dir'), { recursive: true });
  // An extended attribute makes ditto write an AppleDouble file into __MACOSX.
  run('xattr', ['-w', 'com.example.corpus', 'resource fork stand-in', join(zipSrc, 'readme.txt')]);
}
const linkSrc = join(work, 'zip-src', 'with-link');
if (!existsSync(linkSrc)) {
  mkdirSync(linkSrc, { recursive: true });
  writeFileSync(join(linkSrc, 'target.txt'), 'the link points here\n');
  symlinkSync('target.txt', join(linkSrc, 'link.txt'));
}
const py = (kind, tmp, src) => run('python3', [zipsPy, 'make', kind, tmp, ...(src ? [src] : [])]);
const ZIP_MAKERS = {
  'zip-r.zip': (tmp) => run('zip', ['-q', '-r', '-X', tmp, '.'], { cwd: zipSrc }),
  'zip-fz-zip64.zip': (tmp) => run('zip', ['-q', '-r', '-X', '-fz', tmp, '.'], { cwd: zipSrc }),
  'ditto-macos.zip': (tmp) => run('ditto', ['-c', '-k', '--sequesterRsrc', '--keepParent', zipSrc, tmp]),
  '7zz-deflate.zip': (tmp) => run('7zz', ['a', '-tzip', '-mm=Deflate', '-bso0', '-bsp0', tmp, '.'], { cwd: zipSrc }),
  'py-stored.zip': (tmp) => py('py-stored', tmp, zipSrc),
  'py-deflated.zip': (tmp) => py('py-deflated', tmp, zipSrc),
  'py-zip64-many-entries.zip': (tmp) => py('py-zip64-many', tmp),
  'unicode-utf8-flag.zip': (tmp) => py('unicode-flag', tmp),
  'unicode-no-flag.zip': (tmp) => py('unicode-noflag', tmp),
  'cp437-no-flag.zip': (tmp) => py('cp437-noflag', tmp),
  'empty-archive.zip': (tmp) => py('empty', tmp),
  'nested.zip': (tmp) => py('nested', tmp),
  'encrypted-zipcrypto.zip': (tmp) => run('zip', ['-q', '-r', '-X', '-P', 'secret', tmp, 'readme.txt', 'docs'], { cwd: zipSrc }),
  'encrypted-aes256.zip': (tmp) => run('7zz', ['a', '-tzip', '-mem=AES256', '-psecret', '-bso0', '-bsp0', tmp, 'readme.txt'], { cwd: zipSrc }),
  'slip-dotdot.zip': (tmp) => py('slip-dotdot', tmp),
  'slip-absolute.zip': (tmp) => py('slip-absolute', tmp),
  'slip-nested-dotdot.zip': (tmp) => py('slip-nested', tmp),
  'slip-backslash.zip': (tmp) => py('slip-backslash', tmp),
  'symlink-entry.zip': (tmp) => run('zip', ['-q', '-r', '-y', '-X', tmp, '.'], { cwd: linkSrc }),
  'duplicate-names.zip': (tmp) => py('duplicate', tmp),
  'case-collision.zip': (tmp) => py('case-collision', tmp),
  'file-dir-conflict.zip': (tmp) => py('file-dir-conflict', tmp),
  'windows-backslash.zip': (tmp) => py('windows-backslash', tmp),
  'dot-entries.zip': (tmp) => py('dot-entries', tmp),
  'bzip2-method.zip': (tmp) => py('bzip2', tmp),
  'data-descriptor.zip': (tmp) => py('data-descriptor', tmp),
  'long-comment.zip': (tmp) => py('comment', tmp),
  'bomb-64m-zeros.zip': (tmp) => py('bomb', tmp),
  'corrupt-data.zip': (tmp) => py('corrupt-data', tmp),
  'truncated.zip': (tmp) => {
    const bytes = readFileSync(out('zips/zip-r.zip'));
    writeFileSync(tmp, bytes.subarray(0, bytes.length - 40));
  },
  'not-a-zip.zip': (tmp) => writeFileSync(tmp, 'This is not an archive.\n'),
  'zero-bytes.zip': (tmp) => writeFileSync(tmp, ''),
};
for (const [name, build] of Object.entries(ZIP_MAKERS)) make(`zips/${name}`, build);

// ---------------------------------------------------------------- oracles

const inventory = walk(filesRoot);
const files = [];
for (const entry of inventory.files) {
  files.push({
    path: entry,
    byteCount: String(statSync(out(entry)).size),
    sha256: await sha256File(out(entry)),
    category: entry.split('/')[0],
  });
}
const fileByPath = new Map(files.map((file) => [file.path, file]));

/** Files and directories below `root`, relative, sorted; hidden files included. */
function walk(root) {
  const result = { files: [], dirs: [] };
  const visit = (dir) => {
    for (const name of readdirSync(dir).sort()) {
      const path = join(dir, name);
      const rel = relative(root, path).split('\\').join('/');
      if (statSync(path).isDirectory()) {
        result.dirs.push(rel);
        visit(path);
      } else {
        result.files.push(rel);
      }
    }
  };
  visit(root);
  return result;
}

// Expectation constructors. A field spec can carry `ios` and `android` overrides.
const eq = (value, extra = {}) => (value === undefined ? { absent: true, ...extra } : { eq: value, ...extra });
const near = (value, tol) => (value === undefined ? { absent: true } : { eq: value, tol });
const rel = (value, relTol) => (value === undefined ? { absent: true } : { eq: value, relTol });
const absent = { absent: true };
const observe = (note) => ({ observe: true, ...(note ? { note } : {}) });

const ORIENTATIONS = { 1: [0, false], 2: [0, true], 3: [180, false], 4: [180, true], 5: [270, true], 6: [90, false], 7: [90, true], 8: [270, false] };

function exiftoolJson(path, ...extra) {
  const result = run('exiftool', ['-j', '-n', ...extra, path], { allowFailure: true });
  try {
    return JSON.parse(result.stdout)[0] ?? {};
  } catch {
    return {};
  }
}

function ffprobeJson(path) {
  const result = run('ffprobe', ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', path], { allowFailure: true });
  if (result.status !== 0) return undefined;
  const json = JSON.parse(result.stdout);
  return json.streams?.length ? json : undefined;
}

function exifDate(date, offset) {
  if (!date) return {};
  const [d, t] = date.trim().split(' ');
  const wall = `${d.replaceAll(':', '-')}T${t}`;
  if (!offset) return { localWallClock: wall, note: 'no OffsetTimeOriginal: read in the device time zone' };
  return { eq: new Date(`${wall}${offset}`).toISOString() };
}

const asText = (value) => (value === undefined ? undefined : String(value));

function imageCase(path) {
  const x = exiftoolJson(out(path));
  const [rotation, mirrored] = ORIENTATIONS[x.Orientation ?? 1];
  const location = x.GPSLatitude === undefined ? undefined : x;
  return {
    kind: eq('image'),
    'image.width': eq(x.ImageWidth),
    'image.height': eq(x.ImageHeight),
    'image.rotationDegrees': eq(rotation),
    'image.isMirrored': eq(mirrored),
    capturedAt: x.DateTimeOriginal ? exifDate(x.DateTimeOriginal, x.OffsetTimeOriginal) : absent,
    'location.latitude': location ? near(x.GPSLatitude, 1e-5) : absent,
    'location.longitude': location ? near(x.GPSLongitude, 1e-5) : absent,
    'location.altitude': location ? near(x.GPSAltitude, 0.01) : absent,
    // exiftool -n turns numeric-looking text into numbers ("17.2"); tags are strings.
    'tags.make': eq(asText(x.Make)),
    'tags.model': eq(asText(x.Model)),
    'tags.software': eq(asText(x.Software)),
    'tags.artist': eq(asText(x.Artist)),
    'tags.title': absent,
    video: absent,
    audio: absent,
    durationMs: absent,
  };
}

const VIDEO_CODECS = { h264: 'h264', hevc: 'hevc', av1: 'av1', vp8: 'vp8', vp9: 'vp9', prores: 'prores', mpeg4: 'mpeg4', h263: 'h263' };
const AUDIO_CODECS = { aac: 'aac', mp3: 'mp3', opus: 'opus', vorbis: 'vorbis', flac: 'flac', alac: 'alac', ac3: 'ac3', eac3: 'eac3' };
const audioCodec = (name) => (name?.startsWith('pcm_') ? 'pcm' : (AUDIO_CODECS[name] ?? 'other'));
const ratio = (text) => {
  const [a, b] = String(text ?? '0/0').split('/').map(Number);
  return b ? a / b : undefined;
};

/** The first value of `tag` in the QuickTime groups, in the order the shared C++ reader prefers them. */
function quickTimeTag(groups, ...names) {
  for (const group of ['Keys', 'ItemList', 'UserData']) {
    for (const name of names) {
      const value = groups[`${group}:${name}`];
      if (value !== undefined && value !== '') return String(value);
    }
  }
  return undefined;
}

function parseIso6709(text) {
  const numbers = String(text ?? '').split('/')[0].match(/[+-]\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  return numbers.length >= 2 ? { lat: numbers[0], lon: numbers[1], alt: numbers[2] } : undefined;
}

/**
 * `reader`: 'container' for MP4/MOV/M4A that the shared C++ reader parses on both platforms,
 * 'platform' for files that AVFoundation and MediaMetadataRetriever read.
 */
function avCase(path, reader) {
  const probe = ffprobeJson(out(path));
  const groups = exiftoolJson(out(path), '-a', '-G1', '-api', 'QuickTimeUTC=1');
  const v = probe.streams.find((s) => s.codec_type === 'video' && !s.disposition?.attached_pic);
  const a = probe.streams.find((s) => s.codec_type === 'audio');
  const tagsOf = Object.fromEntries(Object.entries(probe.format.tags ?? {}).map(([k, val]) => [k.toLowerCase(), val]));
  const durationMs = Number(probe.format.duration) * 1000;
  const container = reader === 'container';
  const fields = {
    kind: eq(v ? 'video' : 'audio'),
    durationMs: near(durationMs, container ? 50 : 150),
    image: absent,
  };
  if (v) {
    const sideRotation = v.side_data_list?.find((d) => d.rotation !== undefined)?.rotation ?? 0;
    const frames = Number(v.nb_frames);
    const frameRate = frames > 0 && Number(v.duration) > 0 ? frames / Number(v.duration) : ratio(v.avg_frame_rate);
    Object.assign(fields, {
      'video.width': eq(v.width),
      'video.height': eq(v.height),
      'video.rotationDegrees': eq((((-sideRotation) % 360) + 360) % 360),
      'video.frameRate': rel(frameRate, container ? 0.01 : 0.03),
      'video.codec': eq(VIDEO_CODECS[v.codec_name] ?? 'other'),
      'video.codecTag': container
        ? eq(v.codec_tag_string)
        : { ...observe('AVFoundation code on iOS'), android: absent },
    });
  } else {
    fields.video = absent;
  }
  if (a) {
    Object.assign(fields, {
      'audio.sampleRate': eq(Number(a.sample_rate)),
      'audio.channelCount': eq(a.channels),
      'audio.codec': eq(audioCodec(a.codec_name)),
      'audio.codecTag': container
        ? eq(a.codec_tag_string)
        : { ...observe('Core Audio code on iOS'), android: absent },
    });
  } else {
    fields.audio = absent;
  }
  const streamBitRate = probe.streams.reduce((sum, s) => sum + (Number(s.bit_rate) || 0), 0);
  fields.bitRate = container && streamBitRate > 0 ? rel(streamBitRate, 0.05) : observe();
  // Ogg keeps its Vorbis comments on the stream, not on the container.
  const streamTags = Object.fromEntries(Object.entries(a?.tags ?? {}).map(([k, val]) => [k.toLowerCase(), val]));
  for (const key of ['title', 'artist', 'album']) fields[`tags.${key}`] = eq(tagsOf[key] ?? streamTags[key]);
  if (container) {
    fields['tags.make'] = eq(quickTimeTag(groups, 'Make'));
    fields['tags.model'] = eq(quickTimeTag(groups, 'Model'));
    // The C++ reader maps com.apple.quicktime.software first, then ©swr and ©too, which ffprobe
    // reports as `encoder` (ffmpeg writes its version there).
    fields['tags.software'] = eq(asText(tagsOf['com.apple.quicktime.software'] ?? tagsOf.software ?? tagsOf.encoder));
    const place = parseIso6709(tagsOf['com.apple.quicktime.location.iso6709'] ?? tagsOf.location);
    fields['location.latitude'] = place ? near(place.lat, 1e-4) : absent;
    fields['location.longitude'] = place ? near(place.lon, 1e-4) : absent;
    fields['location.altitude'] = place ? near(place.alt, 0.01) : absent;
    const tagged = tagsOf['com.apple.quicktime.creationdate'];
    const created = tagged ?? tagsOf.creation_time;
    const date = created ? new Date(String(created).replace(/([+-]\d\d)(\d\d)$/, '$1:$2')) : undefined;
    fields.capturedAt = date && date.getTime() > Date.UTC(1971, 0, 1) ? eq(date.toISOString()) : absent;
  } else {
    // Android documents these as missing for files that the platform reader reads.
    for (const key of ['tags.make', 'tags.model', 'tags.software']) fields[key] = { ...observe(), android: absent };
    fields.capturedAt = observe();
    fields['location.latitude'] = observe();
  }
  return fields;
}

const withPlatform = (fields, platform, override) =>
  Object.fromEntries(Object.entries(fields).map(([key, spec]) => [key, { ...spec, [platform]: override(key, spec) }]));

const media = [];
const addMedia = (path, fields, extra = {}) => {
  const file = fileByPath.get(path);
  if (!file) return;
  media.push({
    id: basename(path),
    path,
    fields: { name: eq(basename(path)), byteCount: eq(Number(file.byteCount)), ...fields },
    ...extra,
  });
};

for (const path of inventory.files.filter((p) => p.startsWith('media/photos/'))) {
  const name = basename(path);
  if (name === 'empty.jpg' || name === 'text-named.jpg') {
    addMedia(path, { kind: eq('unknown'), image: absent, video: absent, audio: absent });
  } else if (name === 'jpeg-truncated.jpg') {
    addMedia(path, { kind: observe('the header is intact; image or unknown are both documented outcomes') });
  } else {
    const fields = imageCase(path);
    if (name.endsWith('.gif') || name.endsWith('.png') || name.endsWith('.webp')) {
      fields['tags.artist'] = absent;
    }
    addMedia(path, fields, name.startsWith('Café') ? { variants: ['uri', 'path'] } : {});
  }
}
const CONTAINER = new Set(['.mov', '.mp4', '.m4a']);
for (const path of inventory.files.filter((p) => p.startsWith('media/video/') || p.startsWith('media/audio/'))) {
  const name = basename(path);
  if (name === 'empty.mp4' || name === 'mp4-truncated-moov.mp4') {
    addMedia(path, {}, { error: { code: 'unreadable', note: 'the type says video but the header cannot be parsed' } });
    continue;
  }
  const reader = CONTAINER.has(extname(name)) ? 'container' : 'platform';
  let fields = avCase(path, reader);
  let extra = {};
  if (/\.(mkv|webm|avi|ogg)$/.test(name)) {
    // AVFoundation has no documented support for these containers.
    fields = withPlatform(fields, 'ios', () => observe('no documented AVFoundation support'));
    extra = { error: { code: null, ios: { observe: true } } };
    // Documented in VideoTrackInfo: Android's extractor gives no frame rate for these containers.
    fields['video.frameRate'] = { ...fields['video.frameRate'], android: observe('no frame rate from MediaExtractor') };
  }
  if (name.endsWith('.aiff')) {
    fields = withPlatform(fields, 'android', () => observe('Android has no AIFF extractor'));
    extra = { error: { code: null, android: { observe: true } } };
  }
  if (name.endsWith('.flac')) {
    for (const key of ['tags.title', 'tags.artist', 'tags.album']) {
      fields[key] = { ...fields[key], ios: observe('Vorbis comments through AVFoundation') };
    }
  }
  if (name === 'mp4-vfr.mp4') fields['video.frameRate'] = { ...fields['video.frameRate'], note: 'average of a variable rate' };
  addMedia(path, fields, extra);
}

// Text decoding cases: what python decodes, with the BOM as the open question.
const withoutBom = UTF8_TEXT;
const text = [
  { id: 'utf8', path: 'text/utf8.txt', encoding: 'utf-8', expect: { eq: withoutBom } },
  { id: 'utf8-bom', path: 'text/utf8-bom.txt', encoding: 'utf-8', expect: { oneOf: [withoutBom, `\uFEFF${withoutBom}`], note: 'BOM kept or removed' } },
  { id: 'utf16le-bom', path: 'text/utf16le-bom.txt', encoding: 'utf-16le', expect: { oneOf: [withoutBom, `\uFEFF${withoutBom}`], note: 'BOM kept or removed' } },
  { id: 'utf16be', path: 'text/utf16be.txt', encoding: 'utf-16be', expect: { eq: withoutBom } },
  { id: 'latin1-as-utf8', path: 'text/latin1-not-utf8.txt', encoding: 'utf-8', error: 'invalid-operation' },
  { id: 'crlf', path: 'text/crlf.txt', encoding: 'utf-8', expect: { eq: 'line one\r\nline two\r\n' } },
  { id: 'utf16-odd-length', path: 'text/utf16-odd-length.txt', encoding: 'utf-16le', error: 'invalid-operation' },
  { id: 'utf8-nul', path: 'text/utf8-nul.txt', encoding: 'utf-8', expect: { eq: 'before\u0000after\n' } },
];

// ZIP extraction oracle: python's view of each archive, normalised the way any safe extractor must.
const zipInspect = (path) => JSON.parse(run('python3', [zipsPy, 'inspect', path]));
function zipCase(id, path, options = {}) {
  const info = zipInspect(out(path));
  const base = { id, path, maxByteCount: String(options.maxByteCount ?? 1n << 40n), note: options.note };
  if (!info.ok) return { ...base, error: { code: options.code ?? 'invalid-archive' }, python: info.error };
  const outputFiles = new Map();
  const dirs = new Set();
  let byteCount = 0;
  let unsafe = null;
  for (const entry of info.entries) {
    const name = entry.flagUtf8 ? entry.utf8 : (entry.utf8Strict ?? entry.cp437);
    const parts = name.replaceAll('\\', '/');
    if (parts.startsWith('/') || parts.split('/').includes('..')) unsafe = name;
    const clean = parts.split('/').filter((part) => part && part !== '.').join('/');
    byteCount += entry.size;
    if (entry.isDirectory) {
      if (clean) dirs.add(clean);
    } else {
      outputFiles.set(clean, { path: clean, byteCount: String(entry.size), sha256: entry.sha256, crc32: entry.crc32 });
    }
    for (let i = clean.indexOf('/'); i !== -1; i = clean.indexOf('/', i + 1)) dirs.add(clean.slice(0, i));
  }
  const sampled = outputFiles.size > 2500;
  const fileList = [...outputFiles.values()];
  return {
    ...base,
    error: options.code !== undefined ? { code: options.code, ...(options.errorExtra ?? {}) } : unsafe ? { code: 'invalid-archive', note: `unsafe name ${unsafe}` } : undefined,
    entryCount: info.entries.length,
    byteCount: String(byteCount),
    fileCount: fileList.length,
    files: sampled ? [...fileList.slice(0, 25), ...fileList.slice(-25)] : fileList,
    sampled,
    dirs: sampled ? [] : [...dirs].sort(),
    python: info.entries.map(({ utf8, flagUtf8, size, crc32: crc, method, encrypted, isDirectory }) =>
      ({ name: utf8, flagUtf8, size, crc32: crc, method, encrypted, isDirectory })).slice(0, 60),
  };
}
const zips = [
  zipCase('zip-r', 'zips/zip-r.zip'),
  zipCase('zip-fz-zip64', 'zips/zip-fz-zip64.zip', { note: 'Info-ZIP -fz: ZIP64 extra fields on small entries' }),
  zipCase('ditto-macos', 'zips/ditto-macos.zip', { note: 'Archive Utility style: __MACOSX AppleDouble entries are plain files' }),
  zipCase('7zz-deflate', 'zips/7zz-deflate.zip'),
  zipCase('py-stored', 'zips/py-stored.zip'),
  zipCase('py-deflated', 'zips/py-deflated.zip'),
  zipCase('py-zip64-many-entries', 'zips/py-zip64-many-entries.zip', { note: '65,600 entries: ZIP64 end record' }),
  zipCase('unicode-utf8-flag', 'zips/unicode-utf8-flag.zip'),
  zipCase('unicode-no-flag', 'zips/unicode-no-flag.zip', { note: 'UTF-8 bytes without bit 11, as many tools write' }),
  zipCase('cp437-no-flag', 'zips/cp437-no-flag.zip', { note: 'CP437 bytes without bit 11 (old Windows tools)' }),
  zipCase('empty-archive', 'zips/empty-archive.zip'),
  zipCase('nested', 'zips/nested.zip'),
  zipCase('encrypted-zipcrypto', 'zips/encrypted-zipcrypto.zip', { code: 'unsupported' }),
  zipCase('encrypted-aes256', 'zips/encrypted-aes256.zip', { code: 'unsupported' }),
  zipCase('slip-dotdot', 'zips/slip-dotdot.zip', { code: 'invalid-archive', errorExtra: { escape: '../evil.txt' } }),
  zipCase('slip-absolute', 'zips/slip-absolute.zip', { code: 'invalid-archive', errorExtra: { escape: '/evil.txt' } }),
  zipCase('slip-nested-dotdot', 'zips/slip-nested-dotdot.zip', { code: 'invalid-archive', errorExtra: { escape: '../evil.txt' } }),
  zipCase('slip-backslash', 'zips/slip-backslash.zip', { code: 'invalid-archive', errorExtra: { escape: '../evil.txt' } }),
  zipCase('symlink-entry', 'zips/symlink-entry.zip', { code: 'unsupported' }),
  zipCase('duplicate-names', 'zips/duplicate-names.zip', { code: 'invalid-archive' }),
  // iOS data containers and Android app storage are case-sensitive: both files must exist.
  zipCase('case-collision', 'zips/case-collision.zip', { note: 'Readme.txt and README.txt are two files' }),
  zipCase('file-dir-conflict', 'zips/file-dir-conflict.zip', { code: 'any', errorExtra: { note: 'any [zip/…] code; recorded' } }),
  zipCase('windows-backslash', 'zips/windows-backslash.zip', { note: 'backslashes are folder separators' }),
  zipCase('dot-entries', 'zips/dot-entries.zip'),
  zipCase('bzip2-method', 'zips/bzip2-method.zip', { code: 'unsupported' }),
  zipCase('data-descriptor', 'zips/data-descriptor.zip', { note: 'sizes after the data (flag bit 3), as streaming writers do' }),
  zipCase('long-comment', 'zips/long-comment.zip', { note: 'a 2 KB archive comment before the end' }),
  zipCase('bomb-limit', 'zips/bomb-64m-zeros.zip', { code: 'limit-exceeded', maxByteCount: 1n << 20n }),
  zipCase('bomb-allowed', 'zips/bomb-64m-zeros.zip', { maxByteCount: 64n << 20n }),
  zipCase('corrupt-data', 'zips/corrupt-data.zip', { code: 'invalid-archive' }),
  zipCase('truncated', 'zips/truncated.zip', { code: 'invalid-archive' }),
  zipCase('not-a-zip', 'zips/not-a-zip.zip', { code: 'invalid-archive' }),
  zipCase('zero-bytes', 'zips/zero-bytes.zip', { code: 'invalid-archive' }),
];
const nested = zips.find((z) => z.id === 'nested');
{
  // The inner archive's oracle, from python reading the bytes inside the outer one.
  const innerPath = join(work, 'nested-inner.zip');
  run('python3', ['-c', `import zipfile,sys; open(sys.argv[2],'wb').write(zipfile.ZipFile(sys.argv[1]).read('inner.zip'))`, out('zips/nested.zip'), innerPath]);
  const innerInfo = zipInspect(innerPath);
  nested.inner = { files: innerInfo.entries.filter((e) => !e.isDirectory).map((e) => ({ path: e.utf8, byteCount: String(e.size), sha256: e.sha256 })) };
}

// Archives the phone creates: the expected entries, collected like the writer collects them.
function expectedEntries(sourceRel) {
  const source = out(sourceRel);
  if (statSync(source).isFile()) {
    const data = readFileSync(source);
    return [{ name: basename(sourceRel), size: data.length, crc32: crc32(data) >>> 0, sha256: sha256(data), isDirectory: false }];
  }
  const tree = walk(source);
  return [
    ...tree.dirs.map((dir) => ({ name: `${dir}/`, size: 0, crc32: 0, sha256: null, isDirectory: true })),
    ...tree.files.map((file) => {
      const data = readFileSync(join(source, file));
      return { name: file, size: data.length, crc32: crc32(data) >>> 0, sha256: sha256(data), isDirectory: false };
    }),
  ].sort((a, b) => (a.name < b.name ? -1 : 1));
}
const sha256 = (data) => createHash('sha256').update(data).digest('hex');
const created = [
  { id: 'names', source: 'names' },
  { id: 'deep', source: 'deep' },
  { id: 'many', source: 'many' },
  { id: 'empty-tree', source: 'empty-tree' },
  { id: 'empty-folder', source: 'empty-tree/empty-folder' },
  { id: 'single-photo', source: 'media/photos/jpeg-12mp-o6.jpg' },
  { id: 'video-folder', source: 'media/video' },
].map((spec) => {
  const entries = expectedEntries(spec.source);
  return { ...spec, entryCount: entries.length, entries: entries.length > 2500 ? [] : entries };
});

const generators = [{ id: 'gen-16m', byteCount: String(16n << 20n), sha256: patternSha256(16n << 20n), large: false }];
const LARGE_SIZE = 4_509_715_661n; // 4.2 GiB: above 4 GiB, so ZIP64 sizes are required
if (LARGE) {
  const cache = join(work, 'large-sha256.json');
  const cached = existsSync(cache) ? JSON.parse(readFileSync(cache, 'utf8')) : {};
  if (cached.byteCount !== String(LARGE_SIZE)) {
    console.log('hashing the 4.2 GiB pattern…');
    writeFileSync(cache, JSON.stringify({ byteCount: String(LARGE_SIZE), sha256: patternSha256(LARGE_SIZE) }));
  }
  generators.push({ id: 'large-4.2g', byteCount: String(LARGE_SIZE), sha256: JSON.parse(readFileSync(cache, 'utf8')).sha256, large: true });
}

// What the phone saves to Photos / MediaStore, with the size as displayed (rotation applied).
const displaySize = (path) => {
  const m = media.find((c) => c.path === path);
  const w = m.fields['image.width']?.eq ?? m.fields['video.width']?.eq;
  const h = m.fields['image.height']?.eq ?? m.fields['video.height']?.eq;
  const r = m.fields['image.rotationDegrees']?.eq ?? m.fields['video.rotationDegrees']?.eq ?? 0;
  return r % 180 === 90 ? [h, w] : [w, h];
};
const saverCase = (id, path, collection, extra = {}) => {
  const m = media.find((c) => c.path === path);
  const [displayWidth, displayHeight] = m ? displaySize(path) : [];
  const duration = m?.fields.durationMs?.eq;
  return { id, path, collection, displayWidth, displayHeight, durationMs: duration, byteCount: fileByPath.get(path)?.byteCount, ...extra };
};
const saver = [
  saverCase('jpeg-rotated', 'media/photos/jpeg-exif-o6-newyork.jpg', 'images'),
  saverCase('jpeg-album', 'media/photos/jpeg-exif-o1-paris.jpg', 'images', { album: 'Nitro Toolkit Corpus' }),
  saverCase('heic', 'media/photos/heic-gps.heic', 'images'),
  saverCase('png', 'media/photos/png-320x200.png', 'images'),
  saverCase('gif', 'media/photos/gif-animated.gif', 'images'),
  ...(fileByPath.has('media/photos/webp-320x200.webp') ? [saverCase('webp', 'media/photos/webp-320x200.webp', 'images')] : []),
  saverCase('mov-hevc-portrait', 'media/video/mov-hevc-rot90.mov', 'videos'),
  saverCase('mp4-h264', 'media/video/mp4-h264-aac-faststart.mp4', 'videos'),
  saverCase('webm-vp9', 'media/video/webm-vp9-opus.webm', 'videos', { error: { code: null, ios: { code: 'unsupported', note: 'Photos does not take WebM' } } }),
  saverCase('m4a-audio', 'media/audio/m4a-aac-itunes.m4a', 'audio', { error: { code: null, ios: { code: 'unsupported' } } }),
  saverCase('zip-download', 'zips/zip-r.zip', 'downloads', { error: { code: null, ios: { code: 'unsupported' } } }),
];

const host = new URL(serverUrl).hostname;
const cookieDomainBase = args['cookie-domain-base']
  ?? (/^\d+\.\d+\.\d+\.\d+$/.test(host) ? `${host}.nip.io` : host === 'localhost' ? '127.0.0.1.nip.io' : undefined);

const categories = {};
for (const file of files) {
  const entry = (categories[file.category] ??= { count: 0, byteCount: 0 });
  entry.count++;
  entry.byteCount += Number(file.byteCount);
}
const totalBytes = files.reduce((sum, file) => sum + Number(file.byteCount), 0);
const manifest = {
  version: 1,
  createdAt: new Date().toISOString(),
  serverUrl,
  cookieDomainBase,
  manualShare: Boolean(args['manual-share']),
  large: LARGE,
  pattern: PATTERN,
  summary: { fileCount: files.length, totalBytes, categories, mediaCases: media.length, zipCases: zips.length, notGenerated },
  files,
  emptyDirs: EMPTY_DIRS,
  names: NAMES,
  many: { dir: 'many', count: MANY_COUNT, hidden: '.hidden' },
  deep: { dir: 'deep', leaf: `deep/${deepDir}/leaf.txt` },
  media,
  text,
  zips,
  created,
  generators,
  saver,
  share: ['media/photos/jpeg-12mp-o6.jpg', 'media/video/mp4-h264-aac-faststart.mp4', 'text/utf8.txt'],
};
writeFileSync(manifestPath, JSON.stringify(manifest, null, 1));
rmSync(join(work, 'tmp'), { recursive: true, force: true });

const mb = (bytes) => `${(bytes / 1048576).toFixed(1)} MiB`;
console.log(`corpus: ${files.length} files, ${mb(totalBytes)}, ${media.length} media cases, ${zips.length} zip cases, ` +
  `${created.length} archives to create, ${generators.length} generators${LARGE ? ' (with --large)' : ''}`);
for (const [category, { count, byteCount }] of Object.entries(categories)) console.log(`  ${category.padEnd(8)} ${String(count).padStart(5)} files  ${mb(byteCount)}`);
for (const { id, reason } of notGenerated) console.log(`  not generated: ${id}: ${reason}`);
console.log(`manifest: ${manifestPath}  server: ${serverUrl}  cookie domain base: ${cookieDomainBase ?? '(none)'}`);
