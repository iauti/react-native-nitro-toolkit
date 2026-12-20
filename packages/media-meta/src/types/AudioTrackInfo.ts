import type { AudioCodec } from './AudioCodec'

/**
 * The first audio track of a media file.
 *
 * @see `MediaInfo.audio`
 */
export interface AudioTrackInfo {
  /** Samples per second (Hz), such as 44100. */
  readonly sampleRate?: number
  /** Number of channels, such as 2 for stereo. */
  readonly channelCount?: number
  readonly codec: AudioCodec
  /**
   * The four-character codec code. It is the sample-entry code (`mp4a`) on both
   * platforms when the shared MP4/MOV reader reads the file. For other files,
   * and fragmented MP4, it is a Core Audio code on iOS (`.mp3`, `aac `) and
   * missing on Android.
   */
  readonly codecTag?: string
}
