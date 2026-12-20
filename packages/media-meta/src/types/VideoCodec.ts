/**
 * The compression format of a video track. `'other'` means the format is not
 * listed here or could not be read; `VideoTrackInfo.codecTag` holds the code
 * when there is one.
 *
 * @see `VideoTrackInfo.codec`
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
