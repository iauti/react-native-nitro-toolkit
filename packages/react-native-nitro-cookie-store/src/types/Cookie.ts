export interface Cookie {
  readonly name: string
  readonly value: string
  /** iOS only, like all fields below: Android reports only the name and the value. */
  readonly domain?: string
  readonly path?: string
  /** Missing for a session cookie. */
  readonly expiresAt?: Date
  readonly isSecure?: boolean
  readonly isHttpOnly?: boolean
}
