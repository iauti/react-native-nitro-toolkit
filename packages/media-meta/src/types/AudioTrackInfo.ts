import type { AudioCodec } from './AudioCodec'

/**
 * The first audio track of a media file.
 *
 * @see {@linkcode MediaInfo.audio}
 */
export interface AudioTrackInfo {
  /** Sample rate in hertz (samples per second), such as 44100 or 48000. */
  readonly sampleRate?: number
  /** Number of audio channels, such as 1 for mono or 2 for stereo. */
  readonly channelCount?: number
  /**
   * The compression format. `'other'` when the format is not listed in
   * {@linkcode AudioCodec}.
   */
  readonly codec: AudioCodec
  /**
   * The raw four-character codec code, such as `mp4a` or `sowt`.
   *
   * @remarks
   * For MP4, MOV, M4A and 3GP files that the shared C++ reader reads, it is
   * the sample-entry code on both platforms. For other files and fragmented
   * MP4: iOS gives the Core Audio format code (`.mp3`, `aac `); Android
   * leaves it out.
   */
  readonly codecTag?: string
}
