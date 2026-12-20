import type { HybridObject } from 'react-native-nitro-modules'
import type { LibraryAssetInfo } from '../types/LibraryAssetInfo'
import type { MediaInfo } from '../types/MediaInfo'

/**
 * Reads metadata of media files and media-library assets without decoding
 * them. Use the `MediaMeta` instance that the package exports.
 *
 * Two sources, two costs:
 * - {@linkcode MediaInspector.inspect} opens the file and parses its header.
 * - {@linkcode MediaInspector.inspectLibraryAsset} reads the library's database
 *   row only, which is cheaper but needs library access.
 *
 * Both methods run on native worker threads and never block the JS thread.
 * The number of parallel reads is limited, so `Promise.all` over a gallery is
 * safe: iOS reads at most 4 files at the same time; Android reads at most 4
 * local files and 4 files served by other apps at the same time. More calls
 * wait for a free thread.
 */
export interface MediaInspector
  extends HybridObject<{ ios: 'swift'; android: 'kotlin' }> {
  /**
   * Reads the file attributes and header metadata of a local media file.
   *
   * Only the directory entry and the container header or EXIF block are
   * read. Pixels and audio samples are never decoded, so the cost does not
   * grow with the file size for MP4, MOV, M4A and 3GP files.
   *
   * A readable file that is not media, and a damaged image, resolve with
   * `kind: 'unknown'` and only the file fields.
   *
   * @param uri - The file to read. Both platforms accept `file://` URIs and
   *   absolute paths. Android also accepts `content://` URIs (document
   *   providers, MediaStore, the photo picker).
   * @returns The file's metadata. `uri` in the result is the value passed in.
   * @throws `[media-meta/invalid-uri]` when `uri` is not an accepted form.
   * @throws `[media-meta/not-found]` when nothing exists at `uri`.
   * @throws `[media-meta/permission]` when the app may not read `uri`.
   * @throws `[media-meta/unreadable]` when `uri` is not a regular file, the
   *   file attributes cannot be read, or the file's type says audio or video
   *   but no reader can parse its header.
   * @throws `[media-meta/timeout]` on Android when a content provider does not
   *   open the file in 60 seconds.
   * @throws `[media-meta/unavailable]` on Android when the React Native
   *   application context does not exist yet.
   *
   * @remarks
   * iOS: `ph://` ids and `PHAsset` local identifiers are not files; use
   * {@linkcode MediaInspector.inspectLibraryAsset} for them.
   *
   * Android: a `content://` URI served by another app (cloud storage, the
   * photo picker) runs on its own thread pool, so a slow provider does not
   * block local files. With `ACCESS_MEDIA_LOCATION` granted, a MediaStore URI
   * is opened as the original file, which keeps its GPS data.
   *
   * @example
   * ```ts
   * import { MediaMeta } from '@nitro-toolkit/media-meta'
   *
   * const info = await MediaMeta.inspect('file:///path/to/clip.mov')
   * if (info.video) {
   *   console.log(info.video.width, info.video.height, info.durationMs)
   * }
   * ```
   *
   * @see {@linkcode MediaInfo}
   */
  inspect(uri: string): Promise<MediaInfo>

  /**
   * Reads what the device's media library records about one asset, without
   * opening the file.
   *
   * @param id - The asset id that a picker or media library package returns.
   *   iOS: a `PHAsset` local identifier, or the `ph://<localIdentifier>` form
   *   that `expo-media-library` uses for `Asset.id`. Android: a MediaStore or
   *   photo picker `content://` URI, or a
   *   `content://com.android.providers.media.documents/…` URI, which the
   *   package maps to its MediaStore row.
   * @returns The asset's library row, or `undefined` when the library has no
   *   asset with this id. `id` in the result is the value passed in.
   * @throws `[media-meta/invalid-uri]` on Android when `id` is not a
   *   `content://` URI of MediaStore or the media documents provider, or
   *   MediaStore has no table for it.
   * @throws `[media-meta/permission]` when the app cannot read the library.
   *   On Android, with "Selected photos" access, an asset outside the
   *   selection also rejects with this code.
   * @throws `[media-meta/unreadable]` on Android when the library returns no
   *   answer.
   * @throws `[media-meta/unavailable]` on Android when the React Native
   *   application context does not exist yet.
   *
   * @remarks
   * iOS: needs Photos access (full or limited). The package does not ask for
   * it; request it with your picker or media library package. With limited
   * access, an asset outside the selection resolves `undefined`. Any `id`
   * string is accepted; an unknown one resolves `undefined`.
   *
   * Android: MediaStore URIs need `READ_MEDIA_IMAGES` / `READ_MEDIA_VIDEO` /
   * `READ_MEDIA_AUDIO` (Android 13+) or `READ_EXTERNAL_STORAGE` (Android 12
   * and lower). Photo picker URIs need no permission.
   *
   * @example
   * ```ts
   * import { MediaMeta } from '@nitro-toolkit/media-meta'
   *
   * const asset = await MediaMeta.inspectLibraryAsset(pickedAsset.id)
   * if (asset) {
   *   console.log(asset.displayWidth, asset.displayHeight, asset.byteCount)
   * }
   * ```
   *
   * @see {@linkcode LibraryAssetInfo}
   */
  inspectLibraryAsset(id: string): Promise<LibraryAssetInfo | undefined>
}
