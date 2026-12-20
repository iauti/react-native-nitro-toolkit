import type { VideoCodec } from './VideoCodec'

/**
 * The first video track of a media file.
 *
 * @see `MediaInfo.video`
 */
export interface VideoTrackInfo {
  /**
   * Encoded width in pixels, before {@linkcode VideoTrackInfo.rotationDegrees} is
   * applied. A pixel aspect ratio (anamorphic video) is not applied.
   */
  readonly width: number
  /** Encoded height in pixels, before {@linkcode VideoTrackInfo.rotationDegrees} is applied. */
  readonly height: number
  /**
   * Clockwise rotation (0, 90, 180 or 270) the container asks for on display. For a
   * mirrored track it is the rotation after the mirror; the mirror is not reported.
   */
  readonly rotationDegrees: number
  /** Nominal frames per second, when the container states or implies it. */
  readonly frameRate?: number
  readonly codec: VideoCodec
  /**
   * The four-character codec code. It is the sample-entry code (`hvc1`) on both
   * platforms when the shared MP4/MOV reader reads the file. For other files,
   * and fragmented MP4, it is the AVFoundation code on iOS and missing on Android.
   */
  readonly codecTag?: string
}
