import type { HybridObject } from 'react-native-nitro-modules'
import type { LibraryAssetInfo } from '../types/LibraryAssetInfo'
import type { MediaInfo } from '../types/MediaInfo'

/**
 * Reads metadata of media files and media-library assets without decoding
 * them.
 *
 * Two sources, two costs:
 * - {@linkcode MediaInspector.inspect} opens the file and parses its header.
 * - {@linkcode MediaInspector.inspectLibraryAsset} reads the library's database
 *   row only, which is cheaper but needs library access.
 */
export interface MediaInspector
  extends HybridObject<{ ios: 'swift'; android: 'kotlin' }> {
  /**
   * Read file attributes and header metadata of a local media file.
   *
   * Accepts `file://` URIs and absolute paths on both platforms, and
   * `content://` URIs on Android (document providers, MediaStore, the photo
   * picker). Only the header is read, but on Android a slow document provider
   * can still make this take long.
   *
   * Errors reject the promise; the message holds a `MediaMetaErrorCode` in
   * brackets, which `getMediaMetaErrorCode` extracts:
   * - `[media-meta/invalid-uri]` when `uri` is not an accepted form.
   * - `[media-meta/not-found]` when nothing exists at `uri`.
   * - `[media-meta/permission]` when the app may not read `uri`.
   * - `[media-meta/unreadable]` when the file is not a regular file, or its type
   *   says audio or video but its header cannot be parsed. A damaged image and a
   *   file that is not media resolve with `kind: 'unknown'` instead.
   * - `[media-meta/timeout]` on Android when a content provider does not open the
   *   file in 60 seconds.
   * - `[media-meta/unavailable]` on Android when the React Native context does
   *   not exist yet.
   */
  inspect(uri: string): Promise<MediaInfo>

  /**
   * Read what the media library records about one asset, without opening the
   * file.
   *
   * `id` is a `PHAsset` local identifier on iOS and a MediaStore or photo
   * picker `content://` URI on Android — the same value a picker returns as
   * the asset's id. iOS also accepts the `ph://<localIdentifier>` form that
   * `expo-media-library` uses for `Asset.id`.
   *
   * Android also accepts the `com.android.providers.media.documents` URI
   * that the picker's document fallback returns.
   *
   * Resolves `undefined` when the library has no such asset. Rejects with:
   * - `[media-meta/invalid-uri]` on Android when `id` is not a media URI, or
   *   MediaStore has no table for it.
   * - `[media-meta/permission]` when the app cannot read the library. Photo
   *   picker URIs on Android need no permission. With limited access
   *   ("Selected photos"), assets outside the selection reject with this too
   *   on Android and resolve `undefined` on iOS.
   * - `[media-meta/unreadable]` on Android when the library does not answer.
   * - `[media-meta/unavailable]` on Android when the React Native context does
   *   not exist yet.
   */
  inspectLibraryAsset(id: string): Promise<LibraryAssetInfo | undefined>
}
