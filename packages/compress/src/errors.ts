const ERROR_CODES = [
  'invalid-uri',
  'not-found',
  'already-exists',
  'invalid-archive',
  'unsupported',
  'limit-exceeded',
  'io',
] as const

/** The code in brackets in every error message this package rejects with. */
export type ZipErrorCode = (typeof ERROR_CODES)[number]

// Not anchored: platforms may prefix the message with the native exception's type.
const ERROR_CODE_PATTERN = new RegExp(
  `\\[zip/(${ERROR_CODES.join('|')})\\]`
)

/** Returns the `ZipErrorCode` of an error from this package, or `undefined` for any other value. */
export function getZipErrorCode(
  error: unknown
): ZipErrorCode | undefined {
  const message = error instanceof Error ? error.message : undefined
  return message?.match(ERROR_CODE_PATTERN)?.[1] as
    | ZipErrorCode
    | undefined
}
