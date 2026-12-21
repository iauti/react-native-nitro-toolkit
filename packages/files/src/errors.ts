const ERROR_CODES = [
  'invalid-location',
  'invalid-operation',
  'resource-limit',
  'http',
] as const

/**
 * The code in brackets in the message of a toolkit error, for example
 * `invalid-location` in `[file-toolkit/invalid-location] URI is malformed`.
 *
 * - `'invalid-location'`: an unsafe relative path, a malformed URI, an
 *   unsupported scheme, or a path that leaves its managed root.
 * - `'invalid-operation'`: the destination exists, a parent or entry is
 *   missing, a directory is not empty, the reader or writer is closed, an
 *   atomic install is not possible, the bytes or text are not valid for the
 *   encoding (such as UTF-16 with an odd byte count), or the list cursor is
 *   invalid.
 * - `'resource-limit'`: a file is larger than `maxByteCount`, or a count or
 *   offset is above the platform limit.
 * - `'http'`: `fetchBase64` got an HTTP status that is not 2xx.
 *
 * @see getFileToolkitErrorCode
 */
export type FileToolkitErrorCode = (typeof ERROR_CODES)[number]

// Not anchored: platforms may prefix the message with the native exception's type.
const ERROR_CODE_PATTERN = new RegExp(
  `\\[file-toolkit/(${ERROR_CODES.join('|')})\\]`
)

/**
 * Read the toolkit error code of a caught value.
 *
 * @param error - Any caught value.
 * @returns The `FileToolkitErrorCode`, or `undefined` when `error` is not an
 *   `Error` from this package. Errors from the OS or a content provider (for
 *   example a missing file in `readText`) return `undefined`.
 *
 * @example
 * ```ts
 * try {
 *   await files.readText({ source, encoding: 'utf-8', maxByteCount: 65_536n })
 * } catch (error) {
 *   if (getFileToolkitErrorCode(error) === 'resource-limit') {
 *     // The file is larger than 64 KiB.
 *   } else {
 *     throw error
 *   }
 * }
 * ```
 */
export function getFileToolkitErrorCode(
  error: unknown
): FileToolkitErrorCode | undefined {
  const message = error instanceof Error ? error.message : undefined
  return message?.match(ERROR_CODE_PATTERN)?.[1] as
    | FileToolkitErrorCode
    | undefined
}
