// @nitro-toolkit/media-meta against every media file of the corpus. Oracles: ffprobe and
// exiftool on the Mac (scripts/corpus/build.mjs), with per-platform `observe` where a platform
// reader is allowed to differ.
import { afterAll, describe, it } from 'react-native-harness';
import { MediaMeta, type MediaInfo } from '@nitro-toolkit/media-meta';

import { checkOutcome, codePoints, corpusFile, getPath, messageOf, Report, requireManifest, timed } from './corpus';

const report = new Report('media-meta');
afterAll(() => report.save());

const CODE = /\[media-meta\/([a-z-]+)\]/;

describe('media-meta: corpus', () => {
  it('inspects every media file and matches ffprobe / exiftool', async (context) => {
    const manifest = await requireManifest(context);
    let totalMs = 0;
    for (const media of manifest.media) {
      const uri = corpusFile(media.path).uri;
      for (const variant of media.variants ?? ['uri']) {
        const id = variant === 'uri' ? media.id : `${media.id} (${variant})`;
        const input = variant === 'uri' ? uri : decodeURIComponent(uri.replace(/^file:\/\//, ''));
        const result = await timed<MediaInfo>(() => MediaMeta.inspect(input));
        totalMs += result.ms;
        report.add(id, 'time', 'observe', { ms: Math.round(result.ms) });
        const resolved = checkOutcome(report, id, media.error, result.error, CODE);
        if (!resolved || !result.value) continue;
        for (const [name, spec] of Object.entries(media.fields)) {
          const actual = getPath(result.value, name);
          // iOS file URIs spell names in NFD (Foundation decomposes them); the spelling is observed, not checked.
          report.field(id, name, spec, name === 'name' && typeof actual === 'string' ? actual.normalize('NFC') : actual);
        }
        const spelled = result.value.name ?? '';
        if (/[^\x00-\x7f]/.test(spelled)) report.add(id, 'name spelling', 'observe', { actual: codePoints(spelled) });
        report.add(id, 'mimeType', 'observe', { actual: result.value.mimeType });
      }
    }
    report.time(`inspect ${manifest.media.length} files`, totalMs);
    report.throwIfFailed();
  });

  it('rejects missing files and unsupported URIs with stable codes', async (context) => {
    await requireManifest(context);
    const cases = [
      { id: 'missing file', uri: corpusFile('media/does-not-exist.jpg').uri, code: 'not-found' },
      { id: 'http URL', uri: 'https://example.com/photo.jpg', code: 'invalid-uri' },
      { id: 'relative path', uri: 'corpus/files/media/photos/png-320x200.png', code: 'invalid-uri' },
    ];
    for (const { id, uri, code } of cases) {
      const result = await timed(() => MediaMeta.inspect(uri));
      checkOutcome(report, id, { code }, result.error, CODE);
      if (result.value) report.add(id, 'value', 'observe', { actual: result.value });
    }
    const directory = await timed(() => MediaMeta.inspect(corpusFile('media/photos').uri));
    report.add('directory', 'outcome', 'observe', { actual: directory.error ? messageOf(directory.error) : directory.value?.kind });
    report.throwIfFailed(cases.map((item) => item.id));
  });
});
