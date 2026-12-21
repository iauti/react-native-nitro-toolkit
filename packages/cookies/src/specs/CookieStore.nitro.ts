import type { HybridObject } from 'react-native-nitro-modules'
import type { Cookie } from '../types/Cookie'

/**
 * Reads and clears the cookies that `fetch` uses.
 *
 * Use the `Cookies` instance; do not create your own.
 *
 * @remarks
 * iOS: `HTTPCookieStorage.shared`. Cookies of `WKWebView` are in another store
 * and are not included.
 * Android: `CookieManager`, which web views also use.
 */
export interface CookieStore
  extends HybridObject<{ ios: 'swift'; android: 'kotlin' }> {
  /**
   * Returns the cookies that a request to this URL sends, `HttpOnly` cookies
   * included.
   *
   * @param url - An `http://` or `https://` URL, for example
   *   `https://example.com/account`.
   * @returns The matching cookies, or an empty array. On Android only `name`
   *   and `value` are set.
   * @throws `[cookie-store/invalid-url]` when `url` is not an `http://` or
   *   `https://` URL with a host.
   * @throws `[cookie-store/unavailable]` (Android) when the device has no
   *   web view.
   *
   * @remarks
   * iOS: `invalid-url` throws synchronously from the call, so use `await`
   * inside `try`/`catch`.
   *
   * @example
   * ```ts
   * const cookies = await Cookies.getCookies('https://example.com/account')
   * const isSignedIn = cookies.some((cookie) => cookie.name === 'session')
   * ```
   */
  getCookies(url: string): Promise<Cookie[]>
  /**
   * Removes the cookies that a request to this URL sends. Cookies that this
   * URL does not send stay.
   *
   * @param url - An `http://` or `https://` URL.
   * @throws `[cookie-store/invalid-url]` when `url` is not an `http://` or
   *   `https://` URL with a host.
   * @throws `[cookie-store/unavailable]` (Android) when the device has no
   *   web view.
   *
   * @remarks
   * iOS: deletes each matching cookie. `invalid-url` throws synchronously.
   * Android: the system does not tell which domain and path a cookie has, so
   * the call expires each matching name for every domain and path that applies
   * to the URL, then writes the store to disk. A partitioned cookie can stay;
   * use {@link CookieStore.clearAllCookies} to remove everything.
   *
   * @example
   * ```ts
   * await Cookies.clearCookies('https://example.com/account')
   * ```
   */
  clearCookies(url: string): Promise<void>
  /**
   * Removes the cookies of all sites.
   *
   * @throws `[cookie-store/unavailable]` (Android) when the device has no
   *   web view.
   *
   * @remarks
   * Android: also removes the cookies of web views, and resolves after the
   * store is written to disk.
   *
   * @example
   * ```ts
   * await Cookies.clearAllCookies() // for example on sign-out
   * ```
   */
  clearAllCookies(): Promise<void>
}
