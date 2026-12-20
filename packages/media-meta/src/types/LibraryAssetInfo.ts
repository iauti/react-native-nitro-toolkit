import type { GeoLocation } from './GeoLocation'
import type { MediaKind } from './MediaKind'

/**
 * What the device's media library (iOS Photos, Android MediaStore or the
 * photo picker) records about an asset, read from its database without
 * opening the file.
 *
 * On iOS, an asset edited in Photos describes the edited version: `mimeType`
 * and `byteCount` come from the rendered file, the same one that the
 * dimensions and duration describe. Only `name` stays the name of the
 * original file.
 *
 * @see {@linkcode MediaInspector.inspectLibraryAsset}
 */
export interface LibraryAssetInfo {
  /** The identifier that was looked up, exactly as passed in. */
  readonly id: string
  /** What the asset primarily is: `'image'`, `'video'`, `'audio'` or `'unknown'`. */
  readonly kind: MediaKind
  /** Original file name, such as `IMG_0042.HEIC`. */
  readonly name?: string
  /** MIME type, such as `image/heic`. */
  readonly mimeType?: string
  /**
   * File size in bytes.
   *
   * @remarks
   * iOS: read from an undocumented `PHAssetResource` field, so it can be
   * missing. For an iCloud-only asset it is the size of the cloud file.
   */
  readonly byteCount?: number
  /**
   * Width in pixels as displayed, with the orientation already applied
   * (unlike {@linkcode ImageInfo.width}).
   *
   * @remarks
   * Android: missing for photo picker URIs below API 34, which lack the
   * column, and when MediaStore has not recorded a size.
   */
  readonly displayWidth?: number
  /**
   * Height in pixels as displayed, with the orientation already applied.
   * Missing in the same cases as {@linkcode LibraryAssetInfo.displayWidth}.
   */
  readonly displayHeight?: number
  /** Playing time in milliseconds, for videos and audio. Missing for images. */
  readonly durationMs?: number
  /**
   * When the photo or video was taken.
   *
   * @remarks
   * iOS: the asset's creation date in Photos. Android: MediaStore's
   * `DATE_TAKEN` column.
   */
  readonly capturedAt?: Date
  /**
   * When the asset last changed.
   *
   * @remarks
   * iOS: when Photos last changed the asset.
   * Android: the file's last-modified time that MediaStore records.
   */
  readonly modifiedAt?: Date
  /**
   * Capture location. iOS only: Android removed it from MediaStore, so read
   * it with `inspect` on the same URI instead.
   */
  readonly location?: GeoLocation
  /**
   * Whether the user marked the asset as a favorite.
   *
   * @remarks
   * Android: missing for photo picker URIs and below Android 11 (API 30).
   */
  readonly isFavorite?: boolean
}
