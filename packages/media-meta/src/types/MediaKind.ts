/**
 * What a piece of media primarily is.
 *
 * - `'image'`: a still image.
 * - `'video'`: a file with a video track. A video with sound is `'video'`.
 * - `'audio'`: a file with an audio track and no video track.
 * - `'unknown'`: the file could not be read as media. Its file fields
 *   (`name`, `byteCount`, `modifiedAt`, `mimeType`) are still filled in.
 *
 * @see {@linkcode MediaInfo.kind}
 * @see {@linkcode LibraryAssetInfo.kind}
 */
export type MediaKind = 'image' | 'video' | 'audio' | 'unknown'
