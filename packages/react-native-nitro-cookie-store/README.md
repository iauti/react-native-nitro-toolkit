# react-native-nitro-cookie-store

Read and clear the HTTP cookies that `fetch` uses in React Native. Built on
[Nitro Modules](https://nitro.margelo.com), part of the
[React Native Nitro Toolkit](https://github.com/iauti/react-native-nitro-toolkit).

```bash
npm install react-native-nitro-cookie-store react-native-nitro-modules@0.37.1
```

Native code is included, so rebuild the app after installing. Expo apps need a
development build.

```ts
import { Cookies } from 'react-native-nitro-cookie-store'

const cookies = await Cookies.getCookies('https://example.com/account')
cookies[0] // { name: 'session', value: '…' }

await Cookies.clearCookies('https://example.com/account')
await Cookies.clearAllCookies()
```

`getCookies` returns the cookies that a request to the URL sends, `HttpOnly` cookies
included. Cookies can contain sign-in tokens: do not log them.

| | iOS | Android |
| --- | --- | --- |
| Store | `HTTPCookieStorage.shared` | `CookieManager` |
| Cookies of web views | not included | included |
| `domain`, `path`, `expiresAt`, `isSecure`, `isHttpOnly` | ✓ | `undefined` |

**Android:** the system does not tell which domain and path a cookie belongs to.
`clearCookies` therefore expires the cookie for each domain and path that applies to the
URL. A partitioned cookie can stay; `clearAllCookies` removes everything.

## Errors

The promise rejects with a coded message, for example `[cookie-store/invalid-url] …`.
Read the code with `getCookieStoreErrorCode(error)`:

| Code | When |
| --- | --- |
| `invalid-url` | the URL is not an `http://` or `https://` URL |
| `unavailable` | Android only: the device has no web view |

## License

MIT © IAUTI Labs
