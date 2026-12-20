/**
 * The compression format of an audio track.
 *
 * - `'aac'`: AAC (`mp4a`).
 * - `'mp3'`: MPEG-1/2 Audio Layer III.
 * - `'opus'`, `'flac'`: the open codecs of the same names.
 * - `'vorbis'`: Vorbis. Only Android reports it.
 * - `'alac'`: Apple Lossless.
 * - `'pcm'`: uncompressed linear PCM (`lpcm`, `sowt`, `twos` and similar).
 * - `'ac3'`, `'eac3'`: Dolby Digital and Dolby Digital Plus.
 * - `'amr'`: AMR narrowband or wideband speech.
 * - `'other'`: a format not listed here, or one the reader could not
 *   identify. {@linkcode AudioTrackInfo.codecTag} holds the raw code when
 *   there is one.
 *
 * @see {@linkcode AudioTrackInfo.codec}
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
