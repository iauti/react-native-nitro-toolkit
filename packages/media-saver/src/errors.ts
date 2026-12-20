const ERROR_CODES = [
  'invalid-uri',
  'not-found',
  'invalid-album',
  'permission',
  'unsupported',
  'unavailable',
  'io',
] as const

/**
 * The code in brackets in every error message of this package, for example
 * `permission` in `[media-saver/permission] NSPhotoLibraryUsageDescription is
 * missing in Info.plist`.
 *
 * - `invalid-uri`: an unsupported URI scheme, or (Android) a URI without a
 *   file name.
 * - `not-found`: the file does not exist.
 * - `invalid-album`: the album name is empty, or (Android) not one folder name.
 * - `permission`: iOS only. No access to Photos, or the usage description is
 *   missing.
 * - `unsupported`: the collection does not take the file.
 * - `unavailable`: Android only. Android 9 or older, or React Native is not
 *   running.
 * - `io`: a read or a write failed.
 *
 * @see {@link getMediaSaverErrorCode}
 */
export type MediaSaverErrorCode = (typeof ERROR_CODES)[number]

// Not anchored: platforms may prefix the message with the native exception's type.
const ERROR_CODE_PATTERN = new RegExp(
  `\\[media-saver/(${ERROR_CODES.join('|')})\\]`
)

/**
 * Reads the code of an error from this package.
 *
 * @param error - Any value, usually from a `catch` block.
 * @returns The {@link MediaSaverErrorCode}, or `undefined` when `error` is not
 *   an `Error` from this package.
 *
 * @example
 * ```ts
 * try {
 *   await MediaSaver.saveFile({ uri, collection: 'images' })
 * } catch (error) {
 *   if (getMediaSaverErrorCode(error) === 'permission') showSettingsHint()
 *   else throw error
 * }
 * ```
 */
export function getMediaSaverErrorCode(
  error: unknown
): MediaSaverErrorCode | undefined {
  const message = error instanceof Error ? error.message : undefined
  return message?.match(ERROR_CODE_PATTERN)?.[1] as
    | MediaSaverErrorCode
    | undefined
}
