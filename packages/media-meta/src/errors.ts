const ERROR_CODES = [
  'invalid-uri',
  'not-found',
  'permission',
  'unreadable',
  'timeout',
  'unavailable',
] as const

/** The code in brackets in every error message this package rejects with. */
export type MediaMetaErrorCode = (typeof ERROR_CODES)[number]

// Not anchored: platforms may prefix the message with the native exception's type.
const ERROR_CODE_PATTERN = new RegExp(
  `\\[media-meta/(${ERROR_CODES.join('|')})\\]`
)

/** Returns the `MediaMetaErrorCode` of an error from this package, or `undefined` for any other value. */
export function getMediaMetaErrorCode(
  error: unknown
): MediaMetaErrorCode | undefined {
  const message = error instanceof Error ? error.message : undefined
  return message?.match(ERROR_CODE_PATTERN)?.[1] as
    | MediaMetaErrorCode
    | undefined
}
