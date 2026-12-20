import type { HybridObject } from 'react-native-nitro-modules'
import type { SaveFileOptions } from '../types/SaveOptions'

/**
 * Saves files to the media library of the device: Photos on iOS, MediaStore
 * on Android.
 *
 * Use the `MediaSaver` instance; do not create your own.
 */
export interface MediaLibraryWriter
  extends HybridObject<{ ios: 'swift'; android: 'kotlin' }> {
  /**
   * Copies a file into the media library, and into an album when you give one.
   *
   * @param options - The file, the collection, and an optional album.
   * @returns The id of the new item: a `PHAsset` local identifier on iOS, a
   *   `content://` MediaStore URI on Android.
   * @throws `[media-saver/invalid-uri]` when the URI has an unsupported scheme,
   *   or (Android) has no file name.
   * @throws `[media-saver/not-found]` when the file does not exist.
   * @throws `[media-saver/invalid-album]` when `album` is empty, or (Android)
   *   is not one folder name.
   * @throws `[media-saver/permission]` (iOS) when the person does not allow
   *   access, or the usage description is missing in Info.plist.
   * @throws `[media-saver/unsupported]` when the collection does not take the
   *   file: `audio` or `downloads` on iOS, a type that MediaStore or Photos
   *   rejects.
   * @throws `[media-saver/unavailable]` (Android) on Android 9 or older, or
   *   when React Native is not running.
   * @throws `[media-saver/io]` when a read or a write fails. On Android the
   *   partial item is deleted.
   *
   * @remarks
   * iOS: asks for Photos access on the first call: add-only access without an
   * album, full access with an album (iOS shows albums only to an app with
   * full access). Input errors (`invalid-uri`, `not-found`, `invalid-album`,
   * `unsupported` for the collection) throw synchronously from the call, so
   * use `await` inside `try`/`catch`.
   * Android: needs Android 10 (API 29) or newer and no permission. The item
   * stays hidden from other apps until the copy is complete.
   *
   * @example
   * ```ts
   * const id = await MediaSaver.saveFile({
   *   uri: 'file:///…/Caches/clip.mp4',
   *   collection: 'videos',
   *   album: 'Trips',
   * })
   * ```
   */
  saveFile(options: SaveFileOptions): Promise<string>
}
