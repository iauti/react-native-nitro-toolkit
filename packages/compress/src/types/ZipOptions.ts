import type { UInt64 } from 'react-native-nitro-modules'

/**
 * What a call does when its output already exists.
 *
 * - `fail`: reject with `[zip/already-exists]` and change nothing.
 * - `replace`: replace the existing archive, or the existing files of an
 *   extraction. Other files in a destination directory stay.
 *
 * @see {@link CreateZipOptions.collision}
 * @see {@link ExtractZipOptions.collision}
 */
export type CollisionPolicy = 'fail' | 'replace'

/** Input of `ZipArchiver.create`. */
export interface CreateZipOptions {
  /**
   * `file://` URI or absolute path of a file or a directory to compress.
   *
   * A file becomes one entry with its file name. The entries of a directory are
   * relative to it: its own name is not in the archive, so `reports/a.pdf`
   * becomes `a.pdf`.
   */
  readonly source: string
  /**
   * `file://` URI or absolute path of the archive to write. Missing parent
   * directories are created. It can be inside `source`: the archive does not
   * contain itself.
   */
  readonly destination: string
  /** What to do when `destination` exists. */
  readonly collision: CollisionPolicy
}

/** Result of `ZipArchiver.create`. */
export interface CreatedZip {
  /** `file://` URI of the archive, with special characters percent-encoded. */
  readonly uri: string
  /** Size of the archive file, in bytes. */
  readonly byteCount: UInt64
  /** Number of entries in the archive: files and directories. */
  readonly entryCount: UInt64
}

/** Input of `ZipArchiver.extract`. */
export interface ExtractZipOptions {
  /** `file://` URI or absolute path of the archive to read. */
  readonly source: string
  /**
   * `file://` URI or absolute path of the directory for the content. It and
   * its missing parent directories are created.
   */
  readonly destination: string
  /**
   * What to do when `destination` exists. With an existing directory, `fail`
   * rejects when one of the archive's files already exists in it, and
   * `replace` replaces those files. An existing file at `destination` always
   * rejects with `[zip/already-exists]`.
   */
  readonly collision: CollisionPolicy
  /**
   * Maximum total size of the extracted files, in bytes (not the size of the
   * archive). The call checks the sizes in the archive before it writes
   * anything and rejects with `[zip/limit-exceeded]` when the total is larger.
   * This protects the device against ZIP bombs.
   */
  readonly maxByteCount: UInt64
}

/** Result of `ZipArchiver.extract`. */
export interface ExtractedFiles {
  /**
   * `file://` URIs of the extracted files, in archive order. Directories are
   * not in the list.
   */
  readonly uris: string[]
  /** Total size of the extracted files, in bytes. */
  readonly byteCount: UInt64
}
