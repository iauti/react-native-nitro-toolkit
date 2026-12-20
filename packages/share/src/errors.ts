const ERROR_CODES = [
  'invalid-uri',
  'not-found',
  'no-app',
  'unavailable',
] as const

/** The code in brackets in every error message this package rejects with. */
export type ShareErrorCode = (typeof ERROR_CODES)[number]

// Not anchored: platforms may prefix the message with the native exception's type.
const ERROR_CODE_PATTERN = new RegExp(
  `\\[share/(${ERROR_CODES.join('|')})\\]`
)

/** Returns the `ShareErrorCode` of an error from this package, or `undefined` for any other value. */
export function getShareErrorCode(
  error: unknown
): ShareErrorCode | undefined {
  const message = error instanceof Error ? error.message : undefined
  return message?.match(ERROR_CODE_PATTERN)?.[1] as
    | ShareErrorCode
    | undefined
}
