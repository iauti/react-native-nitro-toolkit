import { NitroModules } from 'react-native-nitro-modules'
import type { CookieStore } from './specs/CookieStore.nitro'

/**
 * The cookies that `fetch` uses: `HTTPCookieStorage.shared` on iOS, and
 * `CookieManager` on Android, which web views also use. See
 * {@link CookieStore} for the methods.
 *
 * The import throws when the app binary does not contain the native code:
 * rebuild the app after you install the package. Expo Go is not supported.
 *
 * @example
 * ```ts
 * import { Cookies } from '@nitro-toolkit/cookies'
 *
 * const cookies = await Cookies.getCookies('https://example.com')
 * ```
 */
export const Cookies =
  NitroModules.createHybridObject<CookieStore>('CookieStore')
