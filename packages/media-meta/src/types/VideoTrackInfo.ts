import type { VideoCodec } from './VideoCodec'

/**
 * The first video track of a media file.
 *
 * To get the display size, swap `width` and `height` when
 * {@linkcode VideoTrackInfo.rotationDegrees} is 90 or 270.
 *
 * @see {@linkcode MediaInfo.video}
 */
export interface VideoTrackInfo {
  /**
   * Encoded width in pixels, before {@linkcode VideoTrackInfo.rotationDegrees}
   * is applied. A pixel aspect ratio (anamorphic video) is not applied.
   */
  readonly width: number
  /** Encoded height in pixels, before {@linkcode VideoTrackInfo.rotationDegrees} is applied. */
  readonly height: number
  /**
   * Clockwise rotation in degrees (0, 90, 180 or 270) that the track asks for
   * on display. For a mirrored track it is the rotation after the mirror; the
   * mirror is not reported.
   */
  readonly rotationDegrees: number
  /**
   * Average frame rate in frames per second, such as 29.97 or 60.
   *
   * @remarks
   * For MP4, MOV and 3GP files, including fragmented MP4, the shared C++
   * reader gives the sample count over the time the edit list shows the
   * track (ffprobe's stream duration), or over the samples' own durations
   * when there is no edit list or the edit trims the track. For other files,
   * iOS gives the track's nominal rate and Android the container's stated
   * rate. Android gives none for MKV, WebM or AVI: `MediaExtractor` does not
   * report it for them.
   */
  readonly frameRate?: number
  /**
   * The compression format. `'other'` when the format is not listed in
   * {@linkcode VideoCodec}.
   */
  readonly codec: VideoCodec
  /**
   * The raw four-character codec code, such as `avc1` or `hvc1`.
   *
   * @remarks
   * For MP4, MOV and 3GP files, including fragmented MP4, the shared C++
   * reader gives the sample-entry code on both platforms. For other files,
   * iOS gives the AVFoundation media subtype; Android leaves it out.
   */
  readonly codecTag?: string
}
