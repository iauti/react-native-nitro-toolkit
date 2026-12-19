import type { FileInfo } from './FileInfo'
import type {
  FileLocation,
  FileSource,
  ManagedDirectory,
} from './FileLocation'
import type { UInt64 } from 'react-native-nitro-modules'

/** What to do when the destination exists: reject, or replace it. */
export type CollisionPolicy = 'fail' | 'replace'

/**
 * How the destination is installed.
 * - `'required'`: install atomically, or reject.
 * - `'preferred'`: install atomically when possible. The fallback can remove
 *   the old destination before the new one is in place.
 * - `'none'`: no atomic install.
 */
export type Atomicity = 'required' | 'preferred' | 'none'

/**
 * - `'create-new'`: reject when the destination exists.
 * - `'replace'`: replace the contents, or create the file.
 * - `'append'`: add to the end, or create the file. `writeText` appends in
 *   place, so it is never atomic.
 */
export type WriteMode = 'create-new' | 'replace' | 'append'

/**
 * `base64` is for binary files: reads return the bytes as base64, and writes
 * decode base64 or a `data:…;base64,` URI to bytes.
 */
export type TextEncoding = 'utf-8' | 'utf-16le' | 'utf-16be' | 'base64'

export type HashAlgorithm = 'md5' | 'sha-1' | 'sha-256' | 'sha-512'

/** What to do when the entry to remove does not exist: reject, or resolve. */
export type MissingPolicy = 'fail' | 'ignore'

export interface ListOptions {
  /** An existing directory. */
  readonly directory: FileLocation
  /**
   * `nextCursor` from the previous page, unchanged. Leave it out for the first
   * page. It is an offset, so a change to the directory can move entries.
   */
  readonly cursor?: string
  /** The page size. It must be more than 0. */
  readonly maxEntryCount: UInt64
  /** Include the entries of subdirectories. */
  readonly recursive: boolean
}

export interface FilePage {
  readonly items: FileInfo[]
  /** Pass it as `cursor` to get the next page. Missing on the last page. */
  readonly nextCursor?: string
}

export interface ReadTextOptions {
  readonly source: FileLocation
  readonly encoding: TextEncoding
  /** The largest file to read, in encoded bytes (not characters). */
  readonly maxByteCount: UInt64
}

export interface WriteTextOptions {
  readonly destination: FileLocation
  readonly text: string
  readonly encoding: TextEncoding
  readonly mode: WriteMode
  readonly atomicity: Atomicity
  /** Create missing parent directories. When `false`, a missing parent rejects. */
  readonly createParentDirectories: boolean
}

export interface OpenWriterOptions {
  readonly destination: FileLocation
  /** For `'append'`, the writer first copies the existing file into staging. */
  readonly mode: WriteMode
  readonly atomicity: Atomicity
  /** Create missing parent directories. When `false`, a missing parent rejects. */
  readonly createParentDirectories: boolean
}

export interface CreateDirectoryOptions {
  readonly location: FileLocation
  /** Create missing parent directories. When `false`, a missing parent rejects. */
  readonly createParentDirectories: boolean
}

export interface CopyOptions {
  readonly source: FileLocation
  readonly destination: FileLocation
  readonly collision: CollisionPolicy
  readonly atomicity: Atomicity
  /** Copy the file that a symbolic-link source points to, not the link. */
  readonly followSymbolicLinks: boolean
}

export interface MoveOptions {
  readonly source: FileLocation
  readonly destination: FileLocation
  readonly collision: CollisionPolicy
  /** `'preferred'` lets Android copy and then delete when a rename is not possible. */
  readonly atomicity: Atomicity
}

export interface SourceInfo {
  readonly source: FileSource
  /** Display name, when the provider gives one. */
  readonly name?: string
  /** Size in bytes, when the provider gives one. */
  readonly byteCount?: UInt64
}

export interface ImportFileOptions {
  readonly source: FileSource
  readonly destination: FileLocation
  readonly collision: CollisionPolicy
  readonly atomicity: Atomicity
}

export interface RemoveOptions {
  readonly location: FileLocation
  /** Remove a directory with its contents. Required for a directory that is not empty. */
  readonly recursive: boolean
  readonly missing: MissingPolicy
}

export interface HashOptions {
  readonly source: FileLocation
  readonly algorithm: HashAlgorithm
}

export interface DiskSpace {
  readonly availableByteCount: UInt64
  readonly totalByteCount: UInt64
}

export interface ClearManagedDirectoryOptions {
  readonly directory: ManagedDirectory
  /** Also remove subdirectories. When `false`, subdirectories are kept. */
  readonly recursive: boolean
}

export interface ClearResult {
  readonly removedEntryCount: UInt64
  /** The sum of the removed entries' sizes. Free space can change by a different amount. */
  readonly reclaimedByteCount: UInt64
}

export interface ReadChunk {
  /** The bytes read. It can be shorter than asked, and empty at end of file. */
  readonly data: ArrayBuffer
  /** The file offset of the first byte in `data`. */
  readonly offset: UInt64
  /** `true` when the read reached the end of the file. */
  readonly isEndOfFile: boolean
}
