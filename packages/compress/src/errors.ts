const ERROR_CODES = [
  'invalid-uri',
  'not-found',
  'already-exists',
  'invalid-archive',
  'unsupported',
  'limit-exceeded',
  'io',
] as const

/**
 * The code in brackets in every error message of this package,
 * for example `already-exists` in `[zip/already-exists] /…/reports.zip`.
 *
 * - `invalid-uri`: a path is not a `file://` URI or an absolute path.
 * - `not-found`: the source does not exist.
 * - `already-exists`: the output, or a file in it, exists and the collision
 *   policy is `fail`.
 * - `invalid-archive`: the file is not a ZIP archive, is damaged, or has an
 *   unsafe entry name.
 * - `unsupported`: the archive uses a feature this package does not read.
 * - `limit-exceeded`: the content is larger than `maxByteCount`.
 * - `io`: a read or a write failed.
 *
 * @see {@link getZipErrorCode}
 */
export type ZipErrorCode = (typeof ERROR_CODES)[number]

// Not anchored: platforms may prefix the message with the native exception's type.
const ERROR_CODE_PATTERN = new RegExp(
  `\\[zip/(${ERROR_CODES.join('|')})\\]`
)

/**
 * Reads the code of an error from this package.
 *
 * @param error - Any value, usually from a `catch` block.
 * @returns The {@link ZipErrorCode}, or `undefined` when `error` is not an
 *   `Error` from this package.
 *
 * @example
 * ```ts
 * try {
 *   await ZipArchive.extract({ source, destination, collision: 'fail', maxByteCount: 100_000_000n })
 * } catch (error) {
 *   if (getZipErrorCode(error) !== 'already-exists') throw error
 * }
 * ```
 */
export function getZipErrorCode(
  error: unknown
): ZipErrorCode | undefined {
  const message = error instanceof Error ? error.message : undefined
  return message?.match(ERROR_CODE_PATTERN)?.[1] as
    | ZipErrorCode
    | undefined
}
