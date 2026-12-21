/**
 * An app-owned root folder. Relative paths from `FileSystem.location` resolve
 * below one of these roots.
 *
 * - `'documents'`: files the app keeps.
 * - `'application-support'`: internal app data.
 * - `'cache'`: data the app can create again. The OS can delete it.
 * - `'temporary'`: short-lived work files.
 * - `'downloads'`: an app-owned folder. It is not the public Downloads folder
 *   of the device.
 *
 * @remarks
 * iOS: `Documents`, `Library/Application Support`, `Library/Caches`, the app
 * temporary directory, and `Documents/Downloads`.
 *
 * Android: `Context.filesDir`, `filesDir/ApplicationSupport`,
 * `Context.cacheDir`, `cacheDir/Temporary`, and `filesDir/Downloads`. The roots
 * overlap, so a recursive clear of `'documents'` also clears `'downloads'` and
 * `'application-support'`, and a recursive clear of `'cache'` also clears
 * `'temporary'`.
 *
 * @see https://github.com/iauti/react-native-nitro-toolkit/blob/main/docs/CONCEPTS.md#choose-a-managed-directory
 */
export type ManagedDirectory =
  | 'cache'
  | 'documents'
  | 'downloads'
  | 'temporary'
  | 'application-support'

/**
 * Where a `FileLocation` comes from.
 *
 * - `'managed'`: made by `FileSystem.location` or `FileSystem.root`. Every
 *   operation checks that the path stays inside its managed root, also through
 *   symbolic links.
 * - `'uri'`: made by `FileSystem.fromUri`, or returned in `FileInfo`. It has no
 *   root boundary. Only the OS sandbox limits it.
 */
export type FileLocationOrigin = 'managed' | 'uri'

/**
 * A validated reference to a local file or directory. It does not open the
 * file, and the entry does not need to exist.
 *
 * Make it with `FileSystem.location`, `FileSystem.root` or
 * `FileSystem.fromUri`. Do not write it as an object literal: a hand-made
 * value skips the path checks.
 *
 * @remarks
 * The absolute path of the app sandbox can change between app installs and
 * updates. To store a location, store the `ManagedDirectory` and the relative
 * path, not `uri`.
 */
export interface FileLocation {
  /** How the location was made, and which path checks apply to it. */
  readonly origin: FileLocationOrigin
  /** The canonical, percent-encoded `file://` URI of the entry. */
  readonly uri: string
}

/**
 * The URI scheme of a `FileSource`.
 *
 * @remarks
 * iOS: only `'file'`. Android: `'file'` and `'content'`.
 */
export type FileSourceScheme = 'file' | 'content'

/**
 * A read-only file from outside the app, such as a document picker or share
 * result. You can only pass it to `FileSystem.inspectSource` and
 * `FileSystem.importFile`.
 *
 * Make it with `FileSystem.sourceFromUri`, not as an object literal.
 */
export interface FileSource {
  /** The normalized source URI. */
  readonly uri: string
  /** The scheme of `uri`. */
  readonly scheme: FileSourceScheme
}
