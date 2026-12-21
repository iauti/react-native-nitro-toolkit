# @nitro-toolkit/cookies

Read and clear the HTTP cookies that `fetch` uses in React Native.

[![npm](https://img.shields.io/npm/v/@nitro-toolkit/cookies.svg)](https://www.npmjs.com/package/@nitro-toolkit/cookies)
[![CI](https://github.com/iauti/react-native-nitro-toolkit/actions/workflows/ci.yml/badge.svg)](https://github.com/iauti/react-native-nitro-toolkit/actions/workflows/ci.yml)
[![MIT](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/iauti/react-native-nitro-toolkit/blob/HEAD/LICENSE)
![platforms](https://img.shields.io/badge/platforms-iOS%20%7C%20Android-lightgrey)

## Features

- Read the cookies that a request to a URL sends, `HttpOnly` cookies included.
- Clear the cookies of one URL, for example on sign-out from one service.
- Clear the cookies of all sites.
- Works on the stores that `fetch` uses: `HTTPCookieStorage.shared` (iOS) and
  `CookieManager` (Android).
- Typed error codes (`[cookie-store/…]`).

## Requirements

| | Version |
| --- | --- |
| React Native | New Architecture |
| `react-native-nitro-modules` | 0.37.x (`>=0.37.1 <0.38.0`) |
| iOS | React Native default (`min_ios_version_supported`) |
| Android minSdk | React Native default (library fallback: 23). Needs an installed system web view. |
| Expo | Development build. Expo Go is not supported. |

## Installation

```bash
npm install @nitro-toolkit/cookies react-native-nitro-modules@0.37.1
cd ios && pod install
```

The package contains native code. Rebuild the app after you install it; a Metro
reload is not enough. In Expo, use `npx expo install` and a development build
(`npx expo run:ios` / `npx expo run:android`). No permissions or configuration are
necessary.

## Quick start

```ts
import { Cookies } from '@nitro-toolkit/cookies'

const cookies = await Cookies.getCookies('https://example.com/account')
cookies[0] // { name: 'session', value: '…' } (iOS also sets domain, path, …)

await Cookies.clearCookies('https://example.com/account')
await Cookies.clearAllCookies()
```

Cookies can contain sign-in tokens. Do not log them or send them to analytics.

## API reference

### `Cookies.getCookies(url)`

```ts
getCookies(url: string): Promise<Cookie[]>
```

Returns the cookies that a request to `url` sends, `HttpOnly` cookies included, or
an empty array.

| Parameter | Type | Description |
| --- | --- | --- |
| `url` | `string` | An `http://` or `https://` URL with a host. |

Errors: `invalid-url`, `unavailable` (Android).

### `Cookies.clearCookies(url)`

```ts
clearCookies(url: string): Promise<void>
```

Removes the cookies that a request to `url` sends. Cookies that this URL does not
send stay.

| Parameter | Type | Description |
| --- | --- | --- |
| `url` | `string` | An `http://` or `https://` URL with a host. |

**Android:** the system does not tell which domain and path a cookie belongs to.
The call therefore expires each matching cookie name for every domain and path that
applies to the URL, and then writes the store to disk. A partitioned cookie can
stay; `clearAllCookies` removes everything.

Errors: `invalid-url`, `unavailable` (Android).

### `Cookies.clearAllCookies()`

```ts
clearAllCookies(): Promise<void>
```

Removes the cookies of all sites. On Android this includes the cookies of web
views, and the promise resolves after the store is written to disk.

Errors: `unavailable` (Android).

### `Cookie`

| Field | Type | iOS | Android |
| --- | --- | --- | --- |
| `name` | `string` | name of the cookie | name of the cookie |
| `value` | `string` | value of the cookie | value of the cookie |
| `domain` | `string?` | domain, for example `.example.com` | `undefined` |
| `path` | `string?` | path, for example `/` | `undefined` |
| `expiresAt` | `Date?` | expiry date; `undefined` for a session cookie | `undefined` |
| `isSecure` | `boolean?` | `true` with the `Secure` attribute (HTTPS only) | `undefined` |
| `isHttpOnly` | `boolean?` | `true` with the `HttpOnly` attribute | `undefined` |

### `getCookieStoreErrorCode(error)`

```ts
getCookieStoreErrorCode(error: unknown): CookieStoreErrorCode | undefined
```

Returns the code of an error from this package, or `undefined` for any other value.

### Types

`CookieStore` (type of `Cookies`), `Cookie`, `CookieStoreErrorCode`.

## Platform differences

| | iOS | Android |
| --- | --- | --- |
| Store | `HTTPCookieStorage.shared` | `CookieManager` |
| Cookies of web views | not included (`WKWebView` has its own store) | included |
| `domain`, `path`, `expiresAt`, `isSecure`, `isHttpOnly` | set | `undefined` |
| `clearCookies` | deletes each matching cookie | expires each matching name for every domain and path of the URL |
| `invalid-url` | thrown synchronously | promise rejects |

On iOS, use `await` inside `try`/`catch`, not `.catch()`, to catch `invalid-url`.

## Errors

Every error message contains a code, for example `[cookie-store/invalid-url]
expected an http:// or https:// URL`. Read it with `getCookieStoreErrorCode(error)`.

| Code | When |
| --- | --- |
| `invalid-url` | the URL is malformed, has no host, or is not an `http://` or `https://` URL |
| `unavailable` | Android only: the device has no web view, so `CookieManager` cannot start |

## Troubleshooting

- **A cookie from a web view is missing on iOS:** `WKWebView` keeps its cookies in
  its own store. This package reads only the store of `fetch`.
- **A cookie stays after `clearCookies` on Android:** it is a partitioned cookie.
  Use `clearAllCookies`.

## Related packages

- [@nitro-toolkit/files](https://github.com/iauti/react-native-nitro-toolkit/tree/HEAD/packages/files#readme): read, write, and manage local files.
- [@nitro-toolkit/media-meta](https://github.com/iauti/react-native-nitro-toolkit/tree/HEAD/packages/media-meta#readme): read duration, size, codecs, and capture data of media files.
- [@nitro-toolkit/compress](https://github.com/iauti/react-native-nitro-toolkit/tree/HEAD/packages/compress#readme): create and extract ZIP archives.
- [@nitro-toolkit/share](https://github.com/iauti/react-native-nitro-toolkit/tree/HEAD/packages/share#readme): share files with the share sheet, and open them in other apps.
- [@nitro-toolkit/media-saver](https://github.com/iauti/react-native-nitro-toolkit/tree/HEAD/packages/media-saver#readme): save files to Photos and MediaStore.

## License

MIT © IAUTI Labs
