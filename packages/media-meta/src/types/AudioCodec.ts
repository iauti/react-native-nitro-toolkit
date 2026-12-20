/**
 * The compression format of an audio track. `'other'` means the format is not
 * listed here or could not be read; `AudioTrackInfo.codecTag` holds the code
 * when there is one.
 *
 * @see `AudioTrackInfo.codec`
 */
export type AudioCodec =
  | 'aac'
  | 'mp3'
  | 'opus'
  | 'vorbis'
  | 'flac'
  | 'alac'
  | 'pcm'
  | 'ac3'
  | 'eac3'
  | 'amr'
  | 'other'
