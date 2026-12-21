/**
 * The compression format of a video track.
 *
 * - `'h264'`: H.264 / AVC, including Dolby Vision `dvav` and `dva1` tracks.
 * - `'hevc'`: H.265 / HEVC, including Dolby Vision `dvh1` and `dvhe` tracks.
 * - `'av1'`: AV1, including Dolby Vision `dav1` tracks.
 * - `'vp8'`, `'vp9'`: the Google codecs of the same names.
 * - `'prores'`: Apple ProRes (422 and 4444 families, and ProRes RAW).
 * - `'mpeg4'`: MPEG-4 Part 2 (`mp4v`).
 * - `'h263'`: H.263, common in old 3GP files.
 * - `'other'`: a format not listed here, or one the reader could not
 *   identify. {@linkcode VideoTrackInfo.codecTag} holds the raw code when
 *   there is one.
 *
 * @see {@linkcode VideoTrackInfo.codec}
 */
export type VideoCodec =
  | 'h264'
  | 'hevc'
  | 'av1'
  | 'vp8'
  | 'vp9'
  | 'prores'
  | 'mpeg4'
  | 'h263'
  | 'other'
