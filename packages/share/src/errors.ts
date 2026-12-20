const ERROR_CODES = [
  'invalid-uri',
  'not-found',
  'no-app',
  'unavailable',
] as const

/**
 * The code in brackets in every error message of this package,
 * for example `no-app` in `[share/no-app] no app can open report.xyz`.
 *
 * - `invalid-uri`: no URI, an unsupported scheme, or (Android) a file outside
 *   the storage of the package's `FileProvider`.
 * - `not-found`: a file does not exist.
 * - `no-app`: no installed app can open the file.
 * - `unavailable`: the app cannot show UI now: no visible window (iOS) or
 *   React Native is not running (Android). On iOS also when the share action
 *   fails.
 *
 * @see {@link getShareErrorCode}
 */
export type ShareErrorCode = (typeof ERROR_CODES)[number]

// Not anchored: platforms may prefix the message with the native exception's type.
const ERROR_CODE_PATTERN = new RegExp(
  `\\[share/(${ERROR_CODES.join('|')})\\]`
)

/**
 * Reads the code of an error from this package.
 *
 * @param error - Any value, usually from a `catch` block.
 * @returns The {@link ShareErrorCode}, or `undefined` when `error` is not an
 *   `Error` from this package.
 *
 * @example
 * ```ts
 * try {
 *   await FileSharing.openFile({ uri })
 * } catch (error) {
 *   if (getShareErrorCode(error) !== 'no-app') throw error
 * }
 * ```
 */
export function getShareErrorCode(
  error: unknown
): ShareErrorCode | undefined {
  const message = error instanceof Error ? error.message : undefined
  return message?.match(ERROR_CODE_PATTERN)?.[1] as
    | ShareErrorCode
    | undefined
}
