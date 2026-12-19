/**
 * An app-owned root for relative paths. See docs/CONCEPTS.md for the folder
 * that each value is on iOS and Android.
 */
export type ManagedDirectory =
  | 'cache'
  | 'documents'
  | 'downloads'
  | 'temporary'
  | 'application-support'

/** `'managed'` for a location below a `ManagedDirectory`, `'uri'` for any other. */
export type FileLocationOrigin = 'managed' | 'uri'

/**
 * A validated local file location. Make it with `FileSystem.location`,
 * `FileSystem.root` or `FileSystem.fromUri`, not as an object literal.
 */
export interface FileLocation {
  readonly origin: FileLocationOrigin
  /** The canonical `file://` URI. */
  readonly uri: string
}

/** `'content'` is Android only. */
export type FileSourceScheme = 'file' | 'content'

/** A read-only external source. Make it with `FileSystem.sourceFromUri`. */
export interface FileSource {
  readonly uri: string
  readonly scheme: FileSourceScheme
}
