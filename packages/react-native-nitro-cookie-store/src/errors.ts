const ERROR_CODES = [
  'invalid-url',
  'unavailable',
] as const

/** The code in brackets in every error message this package rejects with. */
export type CookieStoreErrorCode = (typeof ERROR_CODES)[number]

// Not anchored: platforms may prefix the message with the native exception's type.
const ERROR_CODE_PATTERN = new RegExp(
  `\\[cookie-store/(${ERROR_CODES.join('|')})\\]`
)

/** Returns the `CookieStoreErrorCode` of an error from this package, or `undefined` for any other value. */
export function getCookieStoreErrorCode(
  error: unknown
): CookieStoreErrorCode | undefined {
  const message = error instanceof Error ? error.message : undefined
  return message?.match(ERROR_CODE_PATTERN)?.[1] as
    | CookieStoreErrorCode
    | undefined
}
