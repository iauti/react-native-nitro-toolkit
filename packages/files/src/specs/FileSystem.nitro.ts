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
 * Native filesystem operations. Get the instance with
 * `FileToolkit.getFileSystem()`.
 *
 * Synchronous methods only validate input and build references. Promise
 * methods do the file I/O on a native background queue. Toolkit errors have a
 * code in brackets, such as `[file-toolkit/invalid-location]`; read it with
 * `getFileToolkitErrorCode`. Errors from the OS or a content provider have no
 * code. Every method that takes a `FileLocation` rejects with
 * `[file-toolkit/invalid-location]` when a managed location leaves the managed
 * roots.
 *
 * Byte counts, offsets and entry counts are `bigint` (`UInt64`): write
 * `1024n`, not `1024`.
 *
 * @see https://github.com/iauti/react-native-nitro-toolkit/blob/main/docs/API.md
 */
export interface FileSystem
  extends HybridObject<{ ios: 'swift'; android: 'kotlin' }> {
  /**
   * Make a reference to an entry below a managed root. It does not create or
   * open the entry.
   *
   * @param directory - The managed root.
   * @param relativePath - A `/`-separated path below the root, for example
   *   `'notes/hello.txt'`.
   * @returns A location with `origin: 'managed'`.
   * @throws `[file-toolkit/invalid-location]` when `relativePath` is empty,
   *   starts with `/`, contains `\` or a NUL character, has an empty, `.` or
   *   `..` segment, or leaves the root through a symbolic link.
   * @throws `[file-toolkit/invalid-operation]` when the OS does not provide the
   *   root folder.
   *
   * @example
   * ```ts
   * const files = FileToolkit.getFileSystem()
   * const note = files.location('documents', 'notes/hello.txt')
   * ```
   */
  location(
    directory: ManagedDirectory,
    relativePath: string,
  ): FileLocation
  /**
   * Make a reference from an absolute local `file://` URI. It does not grant
   * access: the OS sandbox still applies.
   *
   * @param uri - A percent-encoded `file:///…` URI with no host, query or
   *   fragment.
   * @returns A location with `origin: 'uri'`.
   * @throws `[file-toolkit/invalid-location]` for a raw path, a `content://`
   *   or HTTP URL, a URI with a host, an unencoded space or non-ASCII
   *   character, an encoded `/`, `\` or NUL (`%2F`, `%5C`, `%00`), or a path
   *   that is not valid UTF-8.
   * @see sourceFromUri for picker and share results.
   */
  fromUri(uri: string): FileLocation
  /**
   * Return the location of a managed root folder. It creates the folder when
   * it is missing.
   *
   * @param directory - The managed root.
   * @returns A location with `origin: 'managed'`.
   * @throws `[file-toolkit/invalid-location]` when the root is a symbolic link.
   * @throws `[file-toolkit/invalid-operation]` when the root cannot be created
   *   or is not a directory.
   */
  root(directory: ManagedDirectory): FileLocation
  /**
   * Make a read-only source from a picker or share URI, for `inspectSource`
   * and `importFile`.
   *
   * @param uri - A `file://` URI, or on Android also a `content://` URI.
   * @returns The validated source.
   * @throws `[file-toolkit/invalid-location]` for an unsupported scheme, a
   *   malformed URI, or a `content://` URI without an authority.
   *
   * @remarks
   * iOS: accepts `file://` only, with the same rules as `fromUri`. Configure
   * the picker to return a file copy, for example `copyToCacheDirectory: true`
   * in Expo Document Picker.
   *
   * Android: accepts `file://` and `content://`.
   */
  sourceFromUri(uri: string): FileSource
  /**
   * Read the display name and size of a source, when the provider gives them.
   * It does not keep or renew the permission grant of the provider.
   *
   * @param source - A source from `sourceFromUri`.
   * @returns The metadata, or `undefined` when the source does not exist.
   * @throws `[file-toolkit/invalid-location]` when the scheme of `source` is
   *   not supported on this platform or does not match its `uri`.
   * @throws `[file-toolkit/invalid-operation]` when access is denied or the
   *   provider metadata cannot be read.
   */
  inspectSource(source: FileSource): Promise<SourceInfo | undefined>
  /**
   * Copy an external source into app storage. The data streams through a
   * staging file next to the destination, so memory use stays small for any
   * file size. Missing parent directories are created.
   *
   * There is no size limit, progress callback or cancel. Call it while the app
   * still has the permission grant of the provider.
   *
   * @param options - The source, destination and policies.
   * @returns The metadata of the imported file.
   * @throws `[file-toolkit/invalid-location]` for an invalid source or
   *   destination.
   * @throws `[file-toolkit/invalid-operation]` when the destination exists and
   *   `collision` is `'fail'`, or when an atomic install is not possible and
   *   `atomicity` is `'required'`. Android: also when the source is
   *   unavailable or access is denied.
   *
   * @example
   * ```ts
   * const files = FileToolkit.getFileSystem()
   * const imported = await files.importFile({
   *   source: files.sourceFromUri(pickedUri),
   *   destination: files.location('documents', 'imports/report.pdf'),
   *   collision: 'replace',
   *   atomicity: 'preferred',
   * })
   * ```
   */
  importFile(options: ImportFileOptions): Promise<FileInfo>
  /**
   * Read the metadata of an entry. A symbolic link is not followed.
   *
   * @param location - The entry to inspect.
   * @returns The metadata, or `undefined` when the entry does not exist.
   */
  stat(location: FileLocation): Promise<FileInfo | undefined>
  /**
   * Read one page of the entries of a directory. Hidden dot-files are left
   * out. The whole listing is read and sorted for each page, so a small page
   * size does not lower the native work.
   *
   * @param options - The directory, page size, cursor and recursion.
   * @returns The page and, when more entries follow, `nextCursor`.
   * @throws `[file-toolkit/invalid-operation]` when the location is not a
   *   directory, `maxEntryCount` is `0n`, or the cursor is invalid or past the
   *   end of the listing.
   * @throws `[file-toolkit/resource-limit]` when `maxEntryCount` is above the
   *   platform limit.
   *
   * @remarks
   * The sort order differs. iOS: Finder-like order of the full path
   * (`localizedStandardCompare`); entries with the hidden flag are also left
   * out. Android: case-insensitive order of the full path.
   */
  list(options: ListOptions): Promise<FilePage>
  /**
   * Read and decode a whole file into a string. Use `openReader` for large
   * or binary files.
   *
   * @param options - The file, encoding and byte limit.
   * @returns The decoded text, or base64 for `encoding: 'base64'`.
   * @throws `[file-toolkit/resource-limit]` when the file has more than
   *   `maxByteCount` bytes, or `maxByteCount` is above the platform limit.
   * @throws `[file-toolkit/invalid-operation]` when the bytes are not valid
   *   text in `encoding`, such as UTF-16 with an odd byte count.
   *
   * @example
   * ```ts
   * const text = await files.readText({
   *   source: files.location('documents', 'notes/hello.txt'),
   *   encoding: 'utf-8',
   *   maxByteCount: 1_048_576n, // 1 MiB
   * })
   * ```
   */
  readText(options: ReadTextOptions): Promise<string>
  /**
   * Encode text and write it to a file.
   *
   * @param options - The destination, text, encoding and policies.
   * @returns The metadata of the written file.
   * @throws `[file-toolkit/invalid-operation]` when `mode` is `'create-new'`
   *   and the destination exists, a parent is missing and
   *   `createParentDirectories` is `false`, `text` is not valid base64 for
   *   `encoding: 'base64'`, or an atomic install is not possible and
   *   `atomicity` is `'required'`.
   *
   * @example
   * ```ts
   * await files.writeText({
   *   destination: files.location('documents', 'notes/hello.txt'),
   *   text: 'Hello',
   *   encoding: 'utf-8',
   *   mode: 'replace',
   *   atomicity: 'required',
   *   createParentDirectories: true,
   * })
   * ```
   */
  writeText(options: WriteTextOptions): Promise<FileInfo>
  /**
   * Open an existing file for chunked binary reads. Call `close()` on the
   * reader in a `finally` block.
   *
   * @param location - The file to read. A managed symbolic link is followed
   *   when its target stays inside a managed root.
   * @returns An open reader at position `0n`.
   * @throws `[file-toolkit/invalid-location]` when a managed location or its
   *   link target leaves the managed roots.
   */
  openReader(location: FileLocation): Promise<FileReader>
  /**
   * Open a writer for chunked binary writes. Bytes go to a staging file next to
   * the destination. The destination changes only at `FileWriter.commit()`.
   *
   * @param options - The destination and policies.
   * @returns An open writer. Its `position` is `0n`, or the existing file size
   *   for `'append'`.
   * @throws `[file-toolkit/invalid-operation]` when `mode` is `'create-new'`
   *   and the destination exists, a parent is missing and
   *   `createParentDirectories` is `false`, or the staging file cannot be
   *   created.
   *
   * @example
   * ```ts
   * const writer = await files.openWriter({
   *   destination: files.location('documents', 'out.bin'),
   *   mode: 'replace',
   *   atomicity: 'required',
   *   createParentDirectories: true,
   * })
   * try {
   *   await writer.write(bytes)
   *   await writer.commit()
   * } catch (error) {
   *   await writer.abort()
   *   throw error
   * } finally {
   *   writer.close()
   * }
   * ```
   */
  openWriter(options: OpenWriterOptions): Promise<FileWriter>
  /**
   * Create a directory.
   *
   * @param options - The directory and whether to create its parents.
   * @returns The metadata of the directory.
   * @throws `[file-toolkit/invalid-operation]` (Android) when the directory
   *   cannot be created. iOS rejects with an OS error.
   *
   * @remarks
   * When the directory exists: Android resolves. iOS resolves only with
   * `createParentDirectories: true` and rejects with an OS error otherwise.
   */
  createDirectory(options: CreateDirectoryOptions): Promise<FileInfo>
  /**
   * Copy a file, directory or symbolic link. The copy goes to a staging entry
   * next to the destination first. Missing parent directories are created.
   *
   * @param options - The source, destination and policies.
   * @returns The metadata of the copy.
   * @throws `[file-toolkit/invalid-operation]` when the destination exists and
   *   `collision` is `'fail'`, or an atomic install is not possible and
   *   `atomicity` is `'required'`. Android: also when the source does not
   *   exist. iOS rejects a missing source with an OS error.
   */
  copy(options: CopyOptions): Promise<FileInfo>
  /**
   * Move or rename a file, directory or symbolic link. Missing parent
   * directories are created.
   *
   * @param options - The source, destination and policies.
   * @returns The metadata of the entry at its new location.
   * @throws `[file-toolkit/invalid-operation]` when the destination exists and
   *   `collision` is `'fail'`, or a rename is not possible (for example to
   *   another volume) and `atomicity` is `'required'`. Android: also when the
   *   source does not exist.
   */
  move(options: MoveOptions): Promise<FileInfo>
  /**
   * Remove a file, a directory, or a symbolic link (not its target).
   *
   * @param options - The entry and policies.
   * @throws `[file-toolkit/invalid-operation]` when the entry does not exist
   *   and `missing` is `'fail'`, or a directory is not empty and `recursive`
   *   is `false`.
   */
  remove(options: RemoveOptions): Promise<void>
  /**
   * Hash the contents of a file in chunks of bounded size.
   *
   * @param options - The file and algorithm.
   * @returns The digest as lowercase hexadecimal, for example 64 characters
   *   for `'sha-256'`.
   */
  hash(options: HashOptions): Promise<string>
  /**
   * Read the free and total space of the volume that holds a managed root. It
   * is not a per-folder quota.
   *
   * @param directory - The managed root. It does not need to exist.
   * @returns The space in bytes, as `bigint` values.
   * @throws `[file-toolkit/invalid-location]` when the root is a symbolic link.
   */
  getDiskSpace(directory: ManagedDirectory): Promise<DiskSpace>
  /**
   * Remove the contents of a managed root and keep the root. Hidden entries
   * are removed too.
   *
   * It is not a transaction: a failure can come after some entries are
   * removed. Prefer `remove` on a known app subdirectory.
   *
   * @param options - The root and whether to remove subdirectories.
   * @returns The number of removed entries and their total size. A missing
   *   root resolves with `0n` for both.
   * @throws `[file-toolkit/invalid-location]` when the root is a symbolic link.
   *
   * @remarks
   * Android: roots overlap. A recursive clear of `'documents'` also removes
   * the `'downloads'` and `'application-support'` folders, and a recursive
   * clear of `'cache'` also removes `'temporary'`.
   */
  clearManagedDirectory(
    options: ClearManagedDirectoryOptions,
  ): Promise<ClearResult>
}
