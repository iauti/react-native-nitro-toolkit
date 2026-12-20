const ERROR_CODES = [
  'invalid-url',
  'unavailable',
] as const

/**
 * The code in brackets in every error message of this package, for example
 * `invalid-url` in `[cookie-store/invalid-url] expected an http:// or
 * https:// URL`.
 *
 * - `invalid-url`: the URL is malformed, has no host, or is not `http://` or
 *   `https://`.
 * - `unavailable`: Android only. The device has no web view, so
 *   `CookieManager` cannot start.
 *
 * @see {@link getCookieStoreErrorCode}
 */
export type CookieStoreErrorCode = (typeof ERROR_CODES)[number]

// Not anchored: platforms may prefix the message with the native exception's type.
const ERROR_CODE_PATTERN = new RegExp(
  `\\[cookie-store/(${ERROR_CODES.join('|')})\\]`
)

/**
 * Reads the code of an error from this package.
 *
 * @param error - Any value, usually from a `catch` block.
 * @returns The {@link CookieStoreErrorCode}, or `undefined` when `error` is not
 *   an `Error` from this package.
 *
 * @example
 * ```ts
 * try {
 *   await Cookies.getCookies(url)
 * } catch (error) {
 *   if (getCookieStoreErrorCode(error) === 'invalid-url') return []
 *   throw error
 * }
 * ```
 */
export function getCookieStoreErrorCode(
  error: unknown
): CookieStoreErrorCode | undefined {
  const message = error instanceof Error ? error.message : undefined
  return message?.match(ERROR_CODE_PATTERN)?.[1] as
    | CookieStoreErrorCode
    | undefined
}
