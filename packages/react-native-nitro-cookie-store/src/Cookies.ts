import { NitroModules } from 'react-native-nitro-modules'
import type { CookieStore } from './specs/CookieStore.nitro'

/**
 * The cookies that `fetch` uses: `HTTPCookieStorage.shared` on iOS, and
 * `CookieManager` on Android, which web views also use. The import throws when
 * the app does not contain the native code.
 */
export const Cookies =
  NitroModules.createHybridObject<CookieStore>('CookieStore')
