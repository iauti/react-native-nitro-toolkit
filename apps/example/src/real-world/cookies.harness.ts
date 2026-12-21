// @nitro-toolkit/cookies against scripts/test-server.mjs (/rw/*). The oracle is the server's
// echo of the Cookie header a real request sends: getCookies(url) must name the same cookies.
import { Platform } from 'react-native';
import { afterAll, describe, it } from 'react-native-harness';
import { Cookies, type Cookie } from '@nitro-toolkit/cookies';

import { messageOf, Report, requireManifest } from './corpus';

const report = new Report('cookies');
afterAll(async () => {
  await Cookies.clearAllCookies().catch(() => undefined);
  await report.save();
});

const MANY = 50;
const names = (cookies: Cookie[]) => cookies.map((cookie) => cookie.name).sort();

/** Names in the Cookie header that a request to `url` (a path ending in /echo) sends. */
async function echoed(url: string) {
  const response = await fetch(url, { credentials: 'include', headers: { 'Cache-Control': 'no-store' } });
  const { cookie } = (await response.json()) as { cookie: string | null };
  return (cookie ? cookie.split('; ').map((pair) => pair.slice(0, pair.indexOf('='))) : []).sort();
}

/** getCookies(url) against the header a request to the same URL sends. */
async function compareWithEcho(id: string, url: string) {
  const stored = names(await Cookies.getCookies(url));
  const sent = await echoed(url);
  report.check(id, `getCookies(${url.replace(/^https?:\/\/[^/]+/, '')}) = sent cookies`, JSON.stringify(stored) === JSON.stringify(sent), sent, stored);
  return stored;
}

async function reachable(url: string) {
  try {
    await fetch(url);
    return undefined;
  } catch (error) {
    return messageOf(error);
  }
}

describe('cookies: test server', () => {
  it('stores every attribute case the way the network stack sends it', async (context) => {
    const manifest = await requireManifest(context);
    const server = manifest.serverUrl;
    const down = await reachable(`${server}/rw/echo`);
    if (down) return context.skip(`skipped: ${server} is unreachable (${down}). Start scripts/test-server.mjs; Android needs adb reverse.`);
    const id = 'attributes';
    await Cookies.clearAllCookies();
    await fetch(`${server}/rw/set`, { credentials: 'include' });

    const root = await compareWithEcho(id, `${server}/rw/echo`);
    const deep = await compareWithEcho(id, `${server}/rw/deep/echo`);
    for (const name of ['plain', 'httponly', 'aged', 'lax', 'strict', 'encoded']) report.check(id, `${name} at /`, root.includes(name), 'present', root.includes(name) ? 'present' : 'missing');
    for (const name of ['pathed', 'expired', 'zero']) report.check(id, `${name} not at /`, !root.includes(name), 'absent', root.includes(name) ? 'present' : 'absent');
    report.check(id, 'pathed at /rw/deep', deep.includes('pathed'), 'present', deep.includes('pathed') ? 'present' : 'missing');
    const many = root.filter((name) => name.startsWith('many')).length;
    report.check(id, `${MANY} cookies of one response`, many === MANY, MANY, many);
    report.add(id, 'Secure cookie set over http', 'observe', { actual: root.includes('secure') ? 'stored and sent' : 'not sent' });
    report.add(id, 'SameSite=None without Secure', 'observe', { actual: root.includes('none') ? 'stored and sent' : 'not sent' });

    const all = await Cookies.getCookies(`${server}/rw/deep/x`);
    const byName = new Map(all.map((cookie) => [cookie.name, cookie]));
    report.check(id, 'value kept verbatim', byName.get('encoded')?.value === 'a%20b%3Bc%E2%82%AC', 'a%20b%3Bc%E2%82%AC', byName.get('encoded')?.value);
    report.check(id, 'plain value', byName.get('plain')?.value === '1', '1', byName.get('plain')?.value);
    const aged = byName.get('aged');
    const expiresIn = aged?.expiresAt ? (aged.expiresAt.getTime() - Date.now()) / 1000 : undefined;
    // Android's CookieManager returns name and value only; the other fields are documented as iOS-only.
    if (Platform.OS === 'ios') {
      report.check(id, 'httponly.isHttpOnly', byName.get('httponly')?.isHttpOnly === true, true, byName.get('httponly')?.isHttpOnly);
      report.check(id, 'pathed.path', byName.get('pathed')?.path === '/rw/deep', '/rw/deep', byName.get('pathed')?.path);
      report.check(id, 'aged expires in ~3600 s', expiresIn !== undefined && Math.abs(expiresIn - 3600) < 120, '3600 ± 120 s', expiresIn);
      report.check(id, 'session cookie has no expiresAt', byName.get('plain')?.expiresAt === undefined, '(undefined)', byName.get('plain')?.expiresAt);
      report.add(id, 'domain of a host cookie', 'observe', { actual: byName.get('plain')?.domain });
    } else {
      report.add(id, 'fields besides name and value', 'observe', { actual: byName.get('aged') ?? null });
    }
    report.throwIfFailed([id]);
  });

  it('clearCookies removes what a URL sends; clearAllCookies removes everything', async (context) => {
    const manifest = await requireManifest(context);
    const server = manifest.serverUrl;
    const down = await reachable(`${server}/rw/echo`);
    if (down) return context.skip(`skipped: ${server} is unreachable (${down})`);
    const id = 'clear';
    await Cookies.clearAllCookies();
    await fetch(`${server}/rw/set`, { credentials: 'include' });

    await Cookies.clearCookies(`${server}/`);
    const rootAfter = await compareWithEcho(id, `${server}/rw/echo`);
    report.check(id, 'nothing sent to / after clearCookies(/)', rootAfter.length === 0, [], rootAfter);
    const deepAfter = await compareWithEcho(id, `${server}/rw/deep/echo`);
    report.check(id, 'only the /rw/deep cookie is left', JSON.stringify(deepAfter) === JSON.stringify(['pathed']), ['pathed'], deepAfter);

    await Cookies.clearCookies(`${server}/rw/deep/page`);
    const deepCleared = await compareWithEcho(id, `${server}/rw/deep/echo`);
    report.check(id, 'nothing sent to /rw/deep after clearCookies(/rw/deep/page)', deepCleared.length === 0, [], deepCleared);

    await fetch(`${server}/rw/set`, { credentials: 'include' });
    await Cookies.clearAllCookies();
    const none = await compareWithEcho(id, `${server}/rw/deep/echo`);
    report.check(id, 'nothing sent after clearAllCookies', none.length === 0, [], none);

    report.throwIfFailed([id]);
  });

  it('shares Domain cookies across hosts and keeps host-only cookies on their host', async (context) => {
    const manifest = await requireManifest(context);
    const server = new URL(manifest.serverUrl);
    const base = manifest.cookieDomainBase;
    if (!base) return context.skip('the manifest has no cookieDomainBase');
    const host = (label: string) => `${server.protocol}//${label}.${base}:${server.port || '80'}`;
    const down = await reachable(`${host('a')}/rw/echo`);
    if (down) {
      report.add('domain', 'run', 'skipped', { note: `${host('a')} unreachable: ${down}. Needs DNS for nip.io; iOS ATS blocks http to named hosts.` });
      context.skip(`skipped: ${host('a')} is unreachable (${down})`);
    }
    const id = 'domain';
    await Cookies.clearAllCookies();
    await fetch(`${host('a')}/rw/domain`, { credentials: 'include' });
    const onA = await compareWithEcho(id, `${host('a')}/rw/echo`);
    const onB = await compareWithEcho(id, `${host('b')}/rw/echo`);
    report.check(id, 'host a gets both', JSON.stringify(onA) === JSON.stringify(['dom', 'hostonly']), ['dom', 'hostonly'], onA);
    report.check(id, 'host b gets the Domain cookie only', JSON.stringify(onB) === JSON.stringify(['dom']), ['dom'], onB);
    if (Platform.OS === 'ios') {
      const dom = (await Cookies.getCookies(`${host('b')}/`)).find((cookie) => cookie.name === 'dom');
      report.add(id, 'dom.domain', 'observe', { actual: dom?.domain });
    }

    await Cookies.clearCookies(`${host('b')}/`);
    const bAfter = await compareWithEcho(id, `${host('b')}/rw/echo`);
    const aAfter = await compareWithEcho(id, `${host('a')}/rw/echo`);
    report.check(id, 'clearCookies(b) removes the Domain cookie', bAfter.length === 0, [], bAfter);
    report.check(id, 'host-only cookie of a stays', JSON.stringify(aAfter) === JSON.stringify(['hostonly']), ['hostonly'], aAfter);
    report.throwIfFailed([id]);
  });
});
