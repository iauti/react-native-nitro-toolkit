/**
 * An HTTP cookie that a request to a URL sends.
 *
 * Cookies can hold sign-in tokens. Do not log them or send them to analytics.
 *
 * @remarks
 * Android reports only `name` and `value`: the system does not give the other
 * attributes, so they are `undefined`.
 */
export interface Cookie {
  /** Name of the cookie, for example `session`. */
  readonly name: string
  /** Value of the cookie, as the server set it. */
  readonly value: string
  /**
   * Domain that the cookie belongs to, for example `example.com` or
   * `.example.com`.
   *
   * @remarks
   * iOS: always set. Android: `undefined`.
   */
  readonly domain?: string
  /**
   * Path that the cookie applies to, for example `/`.
   *
   * @remarks
   * iOS: always set. Android: `undefined`.
   */
  readonly path?: string
  /**
   * When the cookie expires.
   *
   * @remarks
   * iOS: `undefined` for a session cookie, which expires when the session ends.
   * Android: always `undefined`.
   */
  readonly expiresAt?: Date
  /**
   * `true` when the cookie has the `Secure` attribute: it is sent only over
   * HTTPS.
   *
   * @remarks
   * iOS: always set. Android: `undefined`.
   */
  readonly isSecure?: boolean
  /**
   * `true` when the cookie has the `HttpOnly` attribute: web pages cannot read
   * it from JavaScript. `getCookies` returns these cookies too.
   *
   * @remarks
   * iOS: always set. Android: `undefined`.
   */
  readonly isHttpOnly?: boolean
}
