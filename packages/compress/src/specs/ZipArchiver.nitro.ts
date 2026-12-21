import type { HybridObject } from 'react-native-nitro-modules'
import type {
  CreatedZip,
  CreateZipOptions,
  ExtractedFiles,
  ExtractZipOptions,
} from '../types/ZipOptions'

/**
 * Creates and extracts ZIP archives. Both platforms run the same C++ code with
 * the system zlib, off the JavaScript thread.
 *
 * Use the `ZipArchive` instance; do not create your own.
 */
export interface ZipArchiver
  extends HybridObject<{ ios: 'c++'; android: 'c++' }> {
  /**
   * Compresses a file, or the contents of a directory, into a new archive.
   *
   * Hidden files and empty directories are included. Symbolic links are
   * skipped. Entries keep their modification time and Unix permissions.
   * Files above 4 GiB and more than 65,535 entries work (ZIP64). The
   * archive is written to a temporary file next to `destination` and then
   * moved into place, so a failed call leaves no partial archive.
   *
   * @param options - What to compress, where to write it, and what to do when
   *   the archive exists.
   * @returns The URI and the size of the new archive.
   * @throws `[zip/invalid-uri]` when `source` or `destination` is not a
   *   `file://` URI or an absolute path.
   * @throws `[zip/not-found]` when `source` does not exist.
   * @throws `[zip/already-exists]` when `destination` exists and `collision`
   *   is `fail`.
   * @throws `[zip/unsupported]` when an entry name is longer than 65,535 bytes.
   * @throws `[zip/io]` when a read or a write fails, for example because the
   *   disk is full.
   *
   * @example
   * ```ts
   * const zip = await ZipArchive.create({
   *   source: 'file:///…/Documents/reports',
   *   destination: 'file:///…/Caches/reports.zip',
   *   collision: 'replace',
   * })
   * console.log(zip.uri, zip.entryCount, zip.byteCount)
   * ```
   */
  create(options: CreateZipOptions): Promise<CreatedZip>
  /**
   * Extracts all files of an archive into a directory.
   *
   * The call checks every file against its CRC-32 checksum. It writes the
   * content to a temporary directory next to `destination` first, so a damaged
   * archive does not change `destination`. Entry names that leave the
   * destination (`../`, absolute paths) reject the archive. File dates and
   * permissions are not restored.
   *
   * @param options - The archive, the target directory, the collision policy,
   *   and the size limit.
   * @returns The URIs of the extracted files and their total size.
   * @throws `[zip/invalid-uri]` when `source` or `destination` is not a
   *   `file://` URI or an absolute path.
   * @throws `[zip/not-found]` when `source` does not exist.
   * @throws `[zip/already-exists]` when `destination` is a file, or when a file
   *   of the archive exists in `destination` and `collision` is `fail` (or the
   *   existing item is a directory).
   * @throws `[zip/invalid-archive]` when the file is not a ZIP archive, is
   *   damaged, fails a checksum, has two entries with the same name, or has an
   *   unsafe entry name.
   * @throws `[zip/unsupported]` when the archive is encrypted, has more than one
   *   part, contains symbolic links, or uses a compression method other than
   *   store or deflate.
   * @throws `[zip/limit-exceeded]` when the content is larger than
   *   `maxByteCount`, or the archive's directory is larger than 256 MiB.
   * @throws `[zip/io]` when a read or a write fails, for example because the
   *   disk is full.
   *
   * @example
   * ```ts
   * const { uris, byteCount } = await ZipArchive.extract({
   *   source: 'file:///…/Caches/reports.zip',
   *   destination: 'file:///…/Documents/restored',
   *   collision: 'fail',
   *   maxByteCount: 500_000_000n, // 500 MB
   * })
   * ```
   */
  extract(options: ExtractZipOptions): Promise<ExtractedFiles>
}
