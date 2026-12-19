import type { GeoLocation } from './GeoLocation'
import type { MediaKind } from './MediaKind'

/**
 * What the device's media library records about an asset, read from its
 * database without opening the file.
 *
 * On iOS an asset edited in Photos describes the edited version: `mimeType` and
 * `byteCount` come from the rendered file, the same one that the dimensions and
 * duration describe. Only `name` stays the name of the original file.
 *
 * @see `MediaInspector.inspectLibraryAsset`
 */
export interface LibraryAssetInfo {
  /** The identifier that was looked up, as passed in. */
  readonly id: string
  readonly kind: MediaKind
  /** Original file name, such as `IMG_0042.HEIC`. */
  readonly name?: string
  /** MIME type, such as `image/heic`. */
  readonly mimeType?: string
  /**
   * Size in bytes. On iOS this comes from an undocumented Photos field and
   * can be missing; for an iCloud-only asset it is the cloud size.
   */
  readonly byteCount?: number
  /**
   * Width in pixels as displayed, with orientation already applied (unlike
   * `ImageInfo.width`). Missing for Android photo picker URIs below API 34,
   * which lack the column.
   */
  readonly displayWidth?: number
  /** Height in pixels as displayed; missing in the same cases as `displayWidth`. */
  readonly displayHeight?: number
  /** Playing time in milliseconds, for videos. */
  readonly durationMs?: number
  /** When the photo or video was taken. */
  readonly capturedAt?: Date
  /** When the library last changed the asset. */
  readonly modifiedAt?: Date
  /** Capture location. iOS only; Android removed it from MediaStore, read it with `inspect` instead. */
  readonly location?: GeoLocation
  /** Whether the user marked the asset as a favourite. Missing for Android photo picker URIs. */
  readonly isFavorite?: boolean
}
