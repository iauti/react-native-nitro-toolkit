/**
 * What a piece of media primarily is.
 *
 * A video file with sound is `'video'`; `'unknown'` means the container could
 * not be read as media, but its file fields are still filled in.
 *
 * @see `MediaInfo.kind`
 */
export type MediaKind = 'image' | 'video' | 'audio' | 'unknown'
