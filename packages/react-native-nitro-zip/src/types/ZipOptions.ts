import type { UInt64 } from 'react-native-nitro-modules'

/**
 * - `fail`: reject with `already-exists` and change nothing.
 * - `replace`: replace existing files. Other files in a destination directory stay.
 */
export type CollisionPolicy = 'fail' | 'replace'

export interface CreateZipOptions {
  /**
   * `file://` URI or absolute path of a file or a directory. The entries of a
   * directory are relative to it: its own name is not in the archive.
   */
  readonly source: string
  /** `file://` URI or absolute path of the archive. Missing parent directories are created. */
  readonly destination: string
  readonly collision: CollisionPolicy
}

export interface CreatedZip {
  readonly uri: string
  readonly byteCount: UInt64
  /** Files and directories in the archive. */
  readonly entryCount: UInt64
}

export interface ExtractZipOptions {
  /** `file://` URI or absolute path of the archive. */
  readonly source: string
  /** `file://` URI or absolute path of the directory for the content. It is created if it is missing. */
  readonly destination: string
  readonly collision: CollisionPolicy
  /** Rejects with `limit-exceeded` when the extracted content is larger. Protects against ZIP bombs. */
  readonly maxByteCount: UInt64
}

export interface ExtractedFiles {
  /** `file://` URIs of the extracted files, without directories. */
  readonly uris: string[]
  readonly byteCount: UInt64
}
