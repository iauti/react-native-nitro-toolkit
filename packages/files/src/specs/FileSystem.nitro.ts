import type { HybridObject } from 'react-native-nitro-modules'
import type { FileInfo } from '../types/FileInfo'
import type {
  ClearManagedDirectoryOptions,
  ClearResult,
  CopyOptions,
  CreateDirectoryOptions,
  DiskSpace,
  FilePage,
  HashOptions,
  ImportFileOptions,
  ListOptions,
  MoveOptions,
  OpenWriterOptions,
  ReadTextOptions,
  RemoveOptions,
  SourceInfo,
  WriteTextOptions,
} from '../types/FileOptions'
import type {
  FileLocation,
  FileSource,
  ManagedDirectory,
} from '../types/FileLocation'
import type { FileReader } from './FileReader.nitro'
import type { FileWriter } from './FileWriter.nitro'

/**
 * Native filesystem operations. Get it with `FileToolkit.getFileSystem()`.
 *
 * Promise methods run on native worker queues. Synchronous methods validate
 * their input and throw on a bad value. Toolkit errors carry a
 * `FileToolkitErrorCode` in brackets; read it with `getFileToolkitErrorCode`.
 * Errors from the OS or a content provider can have no code.
 */
export interface FileSystem
  extends HybridObject<{ ios: 'swift'; android: 'kotlin' }> {
  /**
   * Make a location below a managed root. It does not create the file.
   *
   * @throws `[file-toolkit/invalid-location]` when `relativePath` is absolute,
   * empty, or leaves the root (`..`).
   */
  location(
    directory: ManagedDirectory,
    relativePath: string,
  ): FileLocation
  /**
   * Make a location from an absolute local `file://` URI. Raw paths,
   * `content://` and HTTP URLs throw `[file-toolkit/invalid-location]`.
   */
  fromUri(uri: string): FileLocation
  /** Return the location of a managed root, and create the root when it is missing. */
  root(directory: ManagedDirectory): FileLocation
  /**
   * Make a read-only source for `inspectSource` and `importFile`. Android
   * accepts `file://` and `content://`; iOS accepts `file://` only.
   */
  sourceFromUri(uri: string): FileSource
  /**
   * Read the name and size of a source. Resolves `undefined` when the source
   * is not there. `name` and `byteCount` can be missing. It does not keep the
   * provider's permission grant.
   */
  inspectSource(source: FileSource): Promise<SourceInfo | undefined>
  /**
   * Copy a source into the app with bounded memory, through a staging file
   * next to the destination. Parent directories are created. Use it while the
   * app still has the provider's permission grant.
   */
  importFile(options: ImportFileOptions): Promise<FileInfo>
  /** Read the metadata of an entry. Resolves `undefined` when it does not exist. */
  stat(location: FileLocation): Promise<FileInfo | undefined>
  /**
   * Read one page of a directory, sorted by the platform. Hidden dot-files
   * are left out. Sort order can be different on iOS and Android.
   */
  list(options: ListOptions): Promise<FilePage>
  /**
   * Read and decode a whole file. Rejects with
   * `[file-toolkit/resource-limit]` when the file has more than
   * `maxByteCount` bytes, and with `[file-toolkit/invalid-operation]` when the
   * bytes are not valid text in `encoding`, such as UTF-16 with an odd byte
   * count. Use `openReader` for large or binary files.
   */
  readText(options: ReadTextOptions): Promise<string>
  /** Encode and write text, then resolve with the metadata of the destination. */
  writeText(options: WriteTextOptions): Promise<FileInfo>
  /** Open an existing file for chunked reads. Call `close()` in a `finally` block. */
  openReader(location: FileLocation): Promise<FileReader>
  /**
   * Open a writer that writes to a staging file next to the destination.
   * `commit()` installs the staging file at the destination.
   */
  openWriter(options: OpenWriterOptions): Promise<FileWriter>
  /** Create a directory and resolve with its metadata. */
  createDirectory(options: CreateDirectoryOptions): Promise<FileInfo>
  /** Copy a file or directory through a staging copy. Parent directories are created. */
  copy(options: CopyOptions): Promise<FileInfo>
  /**
   * Move a file or directory. Parent directories are created. With
   * `atomicity: 'required'`, a move to another volume rejects.
   */
  move(options: MoveOptions): Promise<FileInfo>
  /** Remove an entry. A directory that is not empty needs `recursive: true`. */
  remove(options: RemoveOptions): Promise<void>
  /** Hash a file and resolve with the digest in lowercase hexadecimal. */
  hash(options: HashOptions): Promise<string>
  /** Read the capacity of the volume that holds a managed root. It is not a per-folder quota. */
  getDiskSpace(directory: ManagedDirectory): Promise<DiskSpace>
  /**
   * Remove the contents of a managed root but keep the root. Hidden entries
   * are removed too. It is not transactional: a failure can come after some
   * entries are removed. A missing root resolves with zero counts.
   */
  clearManagedDirectory(
    options: ClearManagedDirectoryOptions,
  ): Promise<ClearResult>
}
