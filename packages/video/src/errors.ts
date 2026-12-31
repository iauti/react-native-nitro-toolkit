const ERROR_CODES = [
  'invalid-uri',
  'invalid-options',
  'invalid-state',
  'not-found',
  'unsupported',
  'failed',
  'cancelled',
  'unavailable',
] as const

/**
 * The code in brackets in every error message of this package,
 * for example `unsupported` in `[video/unsupported] no decoder for video/mpeg2`.
 *
 * - `invalid-uri`: the source or output is not a `file://` URI, an absolute
 *   path or (Android, source only) a `content://` URI.
 * - `invalid-options`: `bitRate` or `maxSize` is not a positive number.
 * - `invalid-state`: `start` was called a second time.
 * - `not-found`: the source does not exist.
 * - `unsupported`: no reader or decoder on this device can read the source.
 * - `failed`: the compression stopped with an error.
 * - `cancelled`: `cancel` stopped the compression.
 * - `unavailable`: Android only. React Native is not running.
 *
 * @see {@linkcode getVideoErrorCode}
 */
export type VideoErrorCode = (typeof ERROR_CODES)[number]

// Not anchored: platforms may prefix the message with the native exception's type.
const ERROR_CODE_PATTERN = new RegExp(
  `\\[video/(${ERROR_CODES.join('|')})\\]`
)

/**
 * Reads the {@linkcode VideoErrorCode} from an error that this package
 * rejected with.
 *
 * @param error - Any value caught from a call of this package.
 * @returns The code, or `undefined` when `error` is not an `Error` or its
 *   message holds no code of this package.
 *
 * @example
 * ```ts
 * const video = await compression.start().catch((error: unknown) => {
 *   if (getVideoErrorCode(error) === 'cancelled') return undefined
 *   throw error
 * })
 * ```
 */
export function getVideoErrorCode(error: unknown): VideoErrorCode | undefined {
  const message = error instanceof Error ? error.message : undefined
  return message?.match(ERROR_CODE_PATTERN)?.[1] as VideoErrorCode | undefined
}
