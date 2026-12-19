import type { AudioTrackInfo } from './AudioTrackInfo'
import type { GeoLocation } from './GeoLocation'
import type { ImageInfo } from './ImageInfo'
import type { MediaKind } from './MediaKind'
import type { MediaTags } from './MediaTags'
import type { VideoTrackInfo } from './VideoTrackInfo'

/**
 * Metadata read from a media file's attributes and header.
 *
 * Only the file's directory entry and its container header or EXIF block
 * are read; pixels and samples are never decoded.
 *
 * `kind` tells which track fields can be present:
 * - `'image'`: `image` is present; `video` and `audio` are missing.
 * - `'video'`: `video` is present, and `audio` when the file has sound. `video` is
 *   missing only when Android cannot read the track's size.
 * - `'audio'`: `audio` is present; `image` and `video` are missing.
 * - `'unknown'`: all three are missing.
 *
 * @see `MediaInspector.inspect`
 */
export interface MediaInfo {
  /** The URI that was inspected, as passed in. */
  readonly uri: string
  /** File or display name, when the source has one. */
  readonly name?: string
  /** MIME type from the provider or the file extension. */
  readonly mimeType?: string
  /** Size in bytes, when the source reports one. */
  readonly byteCount?: number
  /** When the file itself was last modified. */
  readonly modifiedAt?: Date
  readonly kind: MediaKind
  /** When the photo or video was taken, from EXIF or container metadata. Placeholder dates (before 1971) are left out. */
  readonly capturedAt?: Date
  /** Capture location. On Android, MediaStore redacts it unless the app holds `ACCESS_MEDIA_LOCATION`. */
  readonly location?: GeoLocation
  /** Playing time in milliseconds, for audio and video. */
  readonly durationMs?: number
  /**
   * Overall bit rate in bits per second, for audio and video. When the
   * shared MP4/MOV reader reads the file, it is the sum of each track's sample
   * bytes over its duration. For other files, and fragmented MP4, iOS sums the
   * tracks' estimated rates and Android reads the container's value.
   */
  readonly bitRate?: number
  /** Present when {@linkcode MediaInfo.kind} is `'image'`. */
  readonly image?: ImageInfo
  /** Present when the file has a video track. */
  readonly video?: VideoTrackInfo
  /** Present when the file has an audio track. */
  readonly audio?: AudioTrackInfo
  readonly tags: MediaTags
}
