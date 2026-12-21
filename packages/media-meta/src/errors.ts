const ERROR_CODES = [
  'invalid-uri',
  'not-found',
  'permission',
  'unreadable',
  'timeout',
  'unavailable',
] as const

/**
 * The code in brackets in every error message this package rejects with,
 * such as `[media-meta/not-found]`.
 *
 * - `'invalid-uri'`: the URI or id is not a form the method accepts.
 * - `'not-found'`: nothing exists at the URI.
 * - `'permission'`: the app may not read the file or the media library.
 * - `'unreadable'`: the source exists but cannot be read, or its audio or
 *   video header cannot be parsed.
 * - `'timeout'`: Android only. A content provider did not open the file in
 *   60 seconds.
 * - `'unavailable'`: Android only. The React Native application context does
 *   not exist yet.
 *
 * @see {@linkcode getMediaMetaErrorCode}
 */
export type MediaMetaErrorCode = (typeof ERROR_CODES)[number]

// Not anchored: platforms may prefix the message with the native exception's type.
const ERROR_CODE_PATTERN = new RegExp(
  `\\[media-meta/(${ERROR_CODES.join('|')})\\]`
)

/**
 * Reads the {@linkcode MediaMetaErrorCode} from an error that this package
 * rejected with.
 *
 * The code can appear anywhere in the message, because the native layer can
 * put the exception's type before it. Match on the returned code, not on the
 * message text.
 *
 * @param error - Any value caught from a `MediaMeta` call, or from any other
 *   code.
 * @returns The code, or `undefined` when `error` is not an `Error` or its
 *   message holds no code of this package.
 *
 * @example
 * ```ts
 * import { getMediaMetaErrorCode, MediaMeta } from '@nitro-toolkit/media-meta'
 *
 * const info = await MediaMeta.inspect(uri).catch((error: unknown) => {
 *   if (getMediaMetaErrorCode(error) === 'not-found') return undefined
 *   throw error
 * })
 * ```
 */
export function getMediaMetaErrorCode(
  error: unknown
): MediaMetaErrorCode | undefined {
  const message = error instanceof Error ? error.message : undefined
  return message?.match(ERROR_CODE_PATTERN)?.[1] as
    | MediaMetaErrorCode
    | undefined
}
