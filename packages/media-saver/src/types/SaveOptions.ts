/**
 * Where the file goes in the media library.
 *
 * | Value | iOS | Android (MediaStore) |
 * | --- | --- | --- |
 * | `images` | Photos | `Pictures/<album>` |
 * | `videos` | Photos | `Movies/<album>` |
 * | `audio` | rejects with `unsupported` | `Music/<album>` |
 * | `downloads` | rejects with `unsupported` | `Download/<album>` |
 *
 * @remarks
 * iOS: the Photos library holds only images and videos.
 * Android: MediaStore rejects a file whose type the collection does not take,
 * for example a PDF in `images`. `downloads` takes any file.
 */
export type MediaCollection = 'images' | 'videos' | 'audio' | 'downloads'

/** Input of `MediaLibraryWriter.saveFile`. */
export interface SaveFileOptions {
  /**
   * The file to save. The package copies it; the source stays.
   *
   * @remarks
   * iOS: a `file://` URI or absolute path of an existing file.
   * Android: also a `content://` URI that your app can read.
   */
  readonly uri: string
  /** The media library collection for the file. */
  readonly collection: MediaCollection
  /**
   * Name of the album that gets the new item. It is created when it is
   * missing. Without it, the item goes to the library only.
   *
   * @remarks
   * iOS: an album in Photos, matched by title. It needs full access to the
   * Photos library and `NSPhotoLibraryUsageDescription`.
   * Android: a subfolder of the collection folder, for example
   * `Movies/Trips`. It must be one folder name: not empty, no `/`, not `.`
   * or `..`.
   */
  readonly album?: string
}
