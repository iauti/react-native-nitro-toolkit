// @nitro-toolkit/share needs a person at the phone: it opens the share sheet with three corpus
// files and waits until the sheet is closed. Runs only when the corpus was built with
// `--manual-share`; the outcome goes to Documents/corpus-out/corpus-report.json.
import { afterAll, describe, it } from 'react-native-harness';
import { FileSharing } from '@nitro-toolkit/share';

import { corpusFile, messageOf, Report, requireManifest, timed } from './real-world/corpus';

const report = new Report('share (manual)');
afterAll(() => report.save());

describe('share: manual', () => {
  it('opens the share sheet with three corpus files and resolves when it closes', async (context) => {
    const manifest = await requireManifest(context);
    if (!manifest.manualShare) return context.skip('manual: build the corpus with --manual-share to run it');
    console.log('[share] The share sheet opens now: share to any target, or close it.');
    const result = await timed(() =>
      FileSharing.shareFiles({ uris: manifest.share.map((path) => corpusFile(path).uri), title: 'Nitro corpus', subject: 'Three corpus files' }),
    );
    report.check('shareFiles', 'promise settled', result.error === undefined, 'resolved', result.value ?? messageOf(result.error));
    report.add('shareFiles', 'outcome', 'observe', { actual: result.value, ms: Math.round(result.ms), note: 'completed, dismissed or unknown' });
    report.throwIfFailed(['shareFiles']);
  });
});
