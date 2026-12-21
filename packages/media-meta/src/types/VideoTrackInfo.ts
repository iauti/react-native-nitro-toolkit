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
  /**
   * Average frames per second, when the container states or implies it. For
   * MP4 and MOV it is the sample count over the time the edit list shows the
   * track (ffprobe's stream duration), or over the samples' own durations when
   * there is no edit list or the edit trims the track. Android does not get it
   * for MKV, WebM or AVI: `MediaExtractor` does not report it for them.
   */
  readonly frameRate?: number
  readonly codec: VideoCodec
  /**
   * The four-character codec code. It is the sample-entry code (`hvc1`) on both
   * platforms when the shared MP4/MOV reader reads the file. For other files,
   * it is the AVFoundation code on iOS and missing on Android.
   */
  readonly codecTag?: string
}
