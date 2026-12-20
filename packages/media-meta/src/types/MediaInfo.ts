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
 * TypeScript does not narrow these fields from `kind`. Check the field
 * itself, such as `if (info.video)`.
 *
 * @see {@linkcode MediaInspector.inspect}
 */
export interface MediaInfo {
  /** The URI that was inspected, exactly as passed in. */
  readonly uri: string
  /** File name, or the provider's display name for a `content://` URI. */
  readonly name?: string
  /** MIME type, such as `video/quicktime`, from the provider or the file extension. */
  readonly mimeType?: string
  /**
   * File size in bytes. Missing when a `content://` provider does not report
   * a size.
   */
  readonly byteCount?: number
  /** When the file itself was last modified. */
  readonly modifiedAt?: Date
  /** What the file primarily is. Tells which of `image`, `video` and `audio` can be present. */
  readonly kind: MediaKind
  /**
   * When the photo or video was taken, from EXIF or container metadata.
   * Placeholder dates (before 1971-01-01) are left out.
   */
  readonly capturedAt?: Date
  /**
   * Capture location, from EXIF GPS or the QuickTime ISO 6709 tag.
   *
   * @remarks
   * Android: MediaStore removes it from the bytes unless the app holds
   * `ACCESS_MEDIA_LOCATION`. Photo picker URIs never carry it.
   */
  readonly location?: GeoLocation
  /** Playing time in milliseconds, for audio and video. */
  readonly durationMs?: number
  /**
   * Overall bit rate in bits per second (bit/s), for audio and video.
   *
   * @remarks
   * For MP4, MOV, M4A and 3GP files that the shared C++ reader reads, it is
   * the sum of each track's sample bytes over its duration, on both
   * platforms. For other files and fragmented MP4: iOS sums the tracks'
   * estimated rates; Android reads the container's value.
   */
  readonly bitRate?: number
  /** Image dimensions and orientation. Present when {@linkcode MediaInfo.kind} is `'image'`. */
  readonly image?: ImageInfo
  /** The first video track. Present when the file has a video track. */
  readonly video?: VideoTrackInfo
  /** The first audio track. Present when the file has an audio track. */
  readonly audio?: AudioTrackInfo
  /** Descriptive text tags. Always present; each of its fields is optional. */
  readonly tags: MediaTags
}
