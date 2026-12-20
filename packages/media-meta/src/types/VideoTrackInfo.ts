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
   * Frame rate in frames per second, such as 29.97 or 60.
   *
   * @remarks
   * For MP4, MOV, M4A and 3GP files that the shared C++ reader reads, it is
   * the average rate: sample count over track duration. For other files and
   * fragmented MP4: iOS gives the track's nominal rate; Android gives the
   * container's stated rate, or the frame count over the duration.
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
   * For MP4, MOV and 3GP files that the shared C++ reader reads, it is the
   * sample-entry code on both platforms. For other files and fragmented MP4:
   * iOS gives the AVFoundation media subtype; Android leaves it out.
   */
  readonly codecTag?: string
}
