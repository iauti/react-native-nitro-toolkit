import { Platform } from 'react-native';
import { beforeAll, describe, expect, it } from 'react-native-harness';
import { Cookies } from 'react-native-nitro-cookie-store';
import { fetchBase64 } from 'react-native-nitro-filetoolkit';

// Needs scripts/test-server.mjs.
const server = 'http://localhost:8099';
const names = async (path: string) =>
  (await Cookies.getCookies(server + path)).map((cookie) => cookie.name).sort();

describe('Cookies', () => {
  beforeAll(async () => {
    await Cookies.clearAllCookies();
    await fetch(`${server}/cookies`);
  });

  it('returns the cookies that a request to the URL sends', async () => {
    expect(await names('/')).toEqual(['lasting', 'root']);
    expect(await names('/deep/path/file')).toEqual(['deep', 'lasting', 'root']);
    const lasting = (await Cookies.getCookies(server)).find(({ name }) => name === 'lasting');
    expect(lasting?.value).toBe('3');
    if (Platform.OS === 'ios') {
      expect(lasting?.path).toBe('/');
      expect(lasting?.expiresAt?.getTime()).toBeGreaterThan(Date.now());
    }
  });

  it('clears the cookies of a URL, and then all cookies', async () => {
    await Cookies.clearCookies(server);
    expect(await names('/deep/path')).toEqual(['deep']);
    await Cookies.clearCookies(`${server}/deep/path/file`);
    expect(await names('/deep/path')).toEqual([]);

    await fetch(`${server}/cookies`);
    expect(await names('/')).toEqual(['lasting', 'root']);
    await Cookies.clearAllCookies();
    expect(await names('/deep/path')).toEqual([]);
  });

  it('rejects other URLs', async () => {
    for (const url of ['', 'localhost', 'file:///a', 'http://']) {
      await expect((async () => Cookies.getCookies(url))()).rejects.toThrow('[cookie-store/invalid-url]');
    }
  });
});

describe('fetchBase64', () => {
  it('returns the bytes as base64 and as a data URI', async () => {
    expect(await fetchBase64(`${server}/icon`)).toEqual({
      base64: 'AAEC/f7/',
      mimeType: 'image/png',
      dataUri: 'data:image/png;base64,AAEC/f7/',
    });
  });

  it('rejects an HTTP error', async () => {
    await expect(fetchBase64(`${server}/missing`)).rejects.toThrow('status 404');
  });
});
