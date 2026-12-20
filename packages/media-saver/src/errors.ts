const ERROR_CODES = [
  'invalid-uri',
  'not-found',
  'invalid-album',
  'permission',
  'unsupported',
  'unavailable',
  'io',
] as const

/** The code in brackets in every error message this package rejects with. */
export type MediaSaverErrorCode = (typeof ERROR_CODES)[number]

// Not anchored: platforms may prefix the message with the native exception's type.
const ERROR_CODE_PATTERN = new RegExp(
  `\\[media-saver/(${ERROR_CODES.join('|')})\\]`
)

/** Returns the `MediaSaverErrorCode` of an error from this package, or `undefined` for any other value. */
export function getMediaSaverErrorCode(
  error: unknown
): MediaSaverErrorCode | undefined {
  const message = error instanceof Error ? error.message : undefined
  return message?.match(ERROR_CODE_PATTERN)?.[1] as
    | MediaSaverErrorCode
    | undefined
}
