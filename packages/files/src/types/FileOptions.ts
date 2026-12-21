import type { FileInfo } from './FileInfo'
import type {
  FileLocation,
  FileSource,
  ManagedDirectory,
} from './FileLocation'
import type { UInt64 } from 'react-native-nitro-modules'

/**
 * What `copy`, `move` and `importFile` do when the destination exists.
 *
 * - `'fail'`: reject with `[file-toolkit/invalid-operation]` and keep the
 *   existing entry.
 * - `'replace'`: replace the existing entry.
 *
 * @remarks
 * `importFile` with `'fail'` claims the destination name exclusively at
 * install time. `copy` and `move` check for the destination before they start,
 * so a concurrent writer can still create it in between.
 */
export type CollisionPolicy = 'fail' | 'replace'

/**
 * How a finished file replaces the destination.
 *
 * - `'required'`: install atomically, or reject with
 *   `[file-toolkit/invalid-operation]`. Readers see the old entry or the new
 *   one, never a partial file.
 * - `'preferred'`: install atomically when possible. Otherwise remove the old
 *   destination and then install the new one. A failure between the two steps
 *   leaves no destination.
 * - `'none'`: no atomic guarantee. `writeText` with `'replace'` writes the
 *   destination in place.
 *
 * @remarks
 * Atomicity covers one install step. It does not make several operations a
 * transaction, and it does not coordinate concurrent writers.
 *
 * @see https://github.com/iauti/react-native-nitro-toolkit/blob/main/docs/CONCEPTS.md#write-policies
 */
export type Atomicity = 'required' | 'preferred' | 'none'

/**
 * How `writeText` and `openWriter` treat the destination.
 *
 * - `'create-new'`: reject with `[file-toolkit/invalid-operation]` when the
 *   destination exists. The install claims the name exclusively.
 * - `'replace'`: replace the contents, or create the file.
 * - `'append'`: add to the end, or create the file.
 *
 * @remarks
 * `writeText` appends in place, so an append is never atomic. `openWriter`
 * first copies the existing file into a staging file, which needs free space
 * for that copy.
 */
export type WriteMode = 'create-new' | 'replace' | 'append'

/**
 * How text maps to the bytes of a file.
 *
 * - `'utf-8'`, `'utf-16le'`, `'utf-16be'`: character encodings. Bytes that
 *   are not valid in the encoding reject with `[file-toolkit/invalid-operation]`.
 * - `'base64'`: for binary files. `readText` returns the bytes as base64.
 *   `writeText` decodes base64, or a `data:…;base64,` URI, to bytes. Invalid
 *   base64 rejects with `[file-toolkit/invalid-operation]`.
 */
export type TextEncoding = 'utf-8' | 'utf-16le' | 'utf-16be' | 'base64'

/**
 * A digest algorithm for `hash`. `'md5'` and `'sha-1'` are for checksums
 * only, not for security.
 */
export type HashAlgorithm = 'md5' | 'sha-1' | 'sha-256' | 'sha-512'

/**
 * What `remove` does when the entry does not exist.
 *
 * - `'fail'`: reject with `[file-toolkit/invalid-operation]`.
 * - `'ignore'`: resolve without a change.
 */
export type MissingPolicy = 'fail' | 'ignore'

/** Options for `FileSystem.list`. */
export interface ListOptions {
  /** The directory to list. It must exist and be a directory. */
  readonly directory: FileLocation
  /**
   * The `nextCursor` of the previous page, unchanged. Use the same
   * `directory` and `recursive` values as for that page.
   *
   * The cursor is an offset, not a snapshot. A change to the directory between
   * pages can skip or repeat entries.
   *
   * @defaultValue `undefined`: the first page.
   */
  readonly cursor?: string
  /**
   * The largest number of entries in one page, as a `bigint`. It must be more
   * than `0n`.
   *
   * @remarks
   * A value above the platform limit rejects with
   * `[file-toolkit/resource-limit]`. iOS: `2n ** 63n - 1n`. Android:
   * `2_147_483_647n`.
   */
  readonly maxEntryCount: UInt64
  /**
   * When `true`, the page also contains the entries of all subdirectories.
   * Symbolic links to directories are not followed.
   */
  readonly recursive: boolean
}

/** One page of directory entries, from `FileSystem.list`. */
export interface FilePage {
  /** The entries of this page, in platform sort order. */
  readonly items: FileInfo[]
  /**
   * The value to pass as `ListOptions.cursor` for the next page. Missing on the
   * last page.
   */
  readonly nextCursor?: string
}

/** Options for `FileSystem.readText`. */
export interface ReadTextOptions {
  /** The file to read. */
  readonly source: FileLocation
  /** How to decode the bytes of the file. */
  readonly encoding: TextEncoding
  /**
   * The largest file to read, in bytes of the file (not characters), as a
   * `bigint`. A larger file rejects with `[file-toolkit/resource-limit]`.
   *
   * @remarks
   * A value above the platform limit also rejects with
   * `[file-toolkit/resource-limit]`. iOS: `2n ** 63n - 1n`. Android:
   * `2_147_483_647n`.
   */
  readonly maxByteCount: UInt64
}

/** Options for `FileSystem.writeText`. */
export interface WriteTextOptions {
  /** The file to write. */
  readonly destination: FileLocation
  /** The text to encode and write. */
  readonly text: string
  /** How to encode `text` to bytes. */
  readonly encoding: TextEncoding
  /** Create, replace, or append. */
  readonly mode: WriteMode
  /**
   * How the new file replaces the destination. Used for `'replace'` only:
   * `'create-new'` always installs exclusively, and `'append'` writes in place.
   */
  readonly atomicity: Atomicity
  /**
   * When `true`, create missing parent directories. When `false`, a missing
   * parent rejects with `[file-toolkit/invalid-operation]`.
   */
  readonly createParentDirectories: boolean
}

/** Options for `FileSystem.openWriter`. */
export interface OpenWriterOptions {
  /** The file that `FileWriter.commit` installs. */
  readonly destination: FileLocation
  /**
   * Create, replace, or append. For `'append'`, the writer first copies the
   * existing file into the staging file.
   */
  readonly mode: WriteMode
  /**
   * How `FileWriter.commit` replaces the destination. Used for `'replace'` and
   * `'append'`; `'create-new'` always installs exclusively.
   */
  readonly atomicity: Atomicity
  /**
   * When `true`, create missing parent directories. When `false`, a missing
   * parent rejects with `[file-toolkit/invalid-operation]`.
   */
  readonly createParentDirectories: boolean
}

/** Options for `FileSystem.createDirectory`. */
export interface CreateDirectoryOptions {
  /** The directory to create. */
  readonly location: FileLocation
  /**
   * When `true`, create missing parent directories. When `false`, a missing
   * parent rejects.
   */
  readonly createParentDirectories: boolean
}

/** Options for `FileSystem.copy`. */
export interface CopyOptions {
  /** The file, directory or symbolic link to copy. */
  readonly source: FileLocation
  /** The location of the copy. Missing parent directories are created. */
  readonly destination: FileLocation
  /** What to do when `destination` exists. */
  readonly collision: CollisionPolicy
  /** How the finished copy replaces `destination`. */
  readonly atomicity: Atomicity
  /**
   * When `true`, a symbolic-link source is copied as the entry it points to.
   * When `false`, the link itself is copied.
   *
   * @remarks
   * iOS: applies to `source` only; links inside a copied directory stay links.
   * Android: applies to `source` and to every link inside a copied directory.
   */
  readonly followSymbolicLinks: boolean
}

/** Options for `FileSystem.move`. */
export interface MoveOptions {
  /** The entry to move. */
  readonly source: FileLocation
  /** The new location. Missing parent directories are created. */
  readonly destination: FileLocation
  /** What to do when `destination` exists. */
  readonly collision: CollisionPolicy
  /**
   * `'required'` allows only an atomic rename, so a move to another volume
   * rejects with `[file-toolkit/invalid-operation]`. `'preferred'` and
   * `'none'` fall back to copy and delete when a rename is not possible. The
   * fallback removes an existing destination first.
   */
  readonly atomicity: Atomicity
}

/** Metadata of an external source, from `FileSystem.inspectSource`. */
export interface SourceInfo {
  /** The source that was inspected. */
  readonly source: FileSource
  /** The display name, when the provider gives one. */
  readonly name?: string
  /**
   * The size in bytes, as a `bigint`, when the provider gives one. It is a
   * hint, not a limit: the imported file can have a different size.
   */
  readonly byteCount?: UInt64
}

/** Options for `FileSystem.importFile`. */
export interface ImportFileOptions {
  /** The external file to copy. */
  readonly source: FileSource
  /** The app location of the copy. Missing parent directories are created. */
  readonly destination: FileLocation
  /** What to do when `destination` exists. */
  readonly collision: CollisionPolicy
  /** How the finished copy replaces `destination`. Used for `'replace'` only. */
  readonly atomicity: Atomicity
}

/** Options for `FileSystem.remove`. */
export interface RemoveOptions {
  /** The entry to remove. A symbolic link is removed, not its target. */
  readonly location: FileLocation
  /**
   * When `true`, remove a directory with all its contents. A directory that is
   * not empty rejects with `[file-toolkit/invalid-operation]` when `false`.
   */
  readonly recursive: boolean
  /** What to do when the entry does not exist. */
  readonly missing: MissingPolicy
}

/** Options for `FileSystem.hash`. */
export interface HashOptions {
  /** The file to hash. */
  readonly source: FileLocation
  /** The digest algorithm. */
  readonly algorithm: HashAlgorithm
}

/**
 * The capacity of the volume that holds a managed root, from
 * `FileSystem.getDiskSpace`. It is not a per-folder quota.
 */
export interface DiskSpace {
  /**
   * The free space in bytes, as a `bigint`.
   *
   * @remarks
   * iOS: the capacity available for important data
   * (`volumeAvailableCapacityForImportantUsage`), which can include space the
   * OS frees on demand. Android: `File.getUsableSpace()`.
   */
  readonly availableByteCount: UInt64
  /** The total size of the volume in bytes, as a `bigint`. */
  readonly totalByteCount: UInt64
}

/** Options for `FileSystem.clearManagedDirectory`. */
export interface ClearManagedDirectoryOptions {
  /** The root to clear. The root itself stays. */
  readonly directory: ManagedDirectory
  /**
   * When `true`, also remove subdirectories with their contents. When `false`,
   * remove only the files directly in the root and keep every subdirectory.
   */
  readonly recursive: boolean
}

/** The result of `FileSystem.clearManagedDirectory`. */
export interface ClearResult {
  /**
   * The number of removed entries, as a `bigint`. Entries inside a removed
   * directory count too.
   */
  readonly removedEntryCount: UInt64
  /**
   * The sum of the sizes of the removed entries, in bytes, as a `bigint`.
   * Free space on the volume can change by a different amount.
   */
  readonly reclaimedByteCount: UInt64
}

/** One chunk from `FileReader.read`. */
export interface ReadChunk {
  /** The bytes read. It can be shorter than asked, and is empty at the end of the file. */
  readonly data: ArrayBuffer
  /** The byte offset in the file of the first byte in `data`, as a `bigint`. */
  readonly offset: UInt64
  /**
   * `true` when the reader position is at or past the file size measured when
   * the reader was opened.
   */
  readonly isEndOfFile: boolean
}
