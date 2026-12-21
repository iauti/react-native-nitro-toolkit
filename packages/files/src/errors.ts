const ERROR_CODES = [
  'invalid-location',
  'invalid-operation',
  'resource-limit',
  'http',
] as const

/**
 * The code in brackets in the message of a toolkit error.
 * - `invalid-location`: an unsafe path, a malformed URI, an unsupported
 *   scheme, or a path that leaves its managed root.
 * - `invalid-operation`: the destination exists, a parent is missing, the
 *   handle is closed, an atomic install is not possible, the cursor is bad,
 *   or the bytes or text are not valid in the encoding.
 * - `resource-limit`: text is larger than `maxByteCount`, or a count or offset
 *   is out of the platform's range.
 * - `http`: `fetchBase64` got an HTTP status that is not 2xx.
 */
export type FileToolkitErrorCode = (typeof ERROR_CODES)[number]

// Not anchored: platforms may prefix the message with the native exception's type.
const ERROR_CODE_PATTERN = new RegExp(
  `\\[file-toolkit/(${ERROR_CODES.join('|')})\\]`
)

/**
 * Returns the `FileToolkitErrorCode` of an error from this package, or
 * `undefined` for any other value. Errors from the OS or a content provider
 * have no code.
 */
export function getFileToolkitErrorCode(
  error: unknown
): FileToolkitErrorCode | undefined {
  const message = error instanceof Error ? error.message : undefined
  return message?.match(ERROR_CODE_PATTERN)?.[1] as
    | FileToolkitErrorCode
    | undefined
}
