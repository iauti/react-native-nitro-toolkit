import type { HybridObject, UInt64 } from 'react-native-nitro-modules'
import type { FileLocation } from '../types/FileLocation'
import type { ReadChunk } from '../types/FileOptions'

/**
 * An open file for chunked binary reads, from `FileSystem.openReader`.
 *
 * Await each call before the next one. Call `close()` in a `finally` block;
 * calls after `close()` reject with `[file-toolkit/invalid-operation]`.
 *
 * @example
 * ```ts
 * const reader = await files.openReader(files.location('cache', 'input.bin'))
 * try {
 *   while (true) {
 *     const chunk = await reader.read(64n * 1024n) // 64 KiB
 *     handle(chunk.data)
 *     if (chunk.isEndOfFile) break
 *   }
 * } finally {
 *   reader.close()
 * }
 * ```
 */
export interface FileReader
  extends HybridObject<{ ios: 'swift'; android: 'kotlin' }> {
  /** The file that this reader reads. */
  readonly location: FileLocation
  /** The byte offset of the next read, as a `bigint`. It starts at `0n`. */
  readonly position: UInt64
  /**
   * Read up to `maxByteCount` bytes at `position`, then move `position` past
   * them. A chunk can be shorter than asked.
   *
   * The end of the file is the file size when the reader was opened. Do not
   * change the file while you read it.
   *
   * @param maxByteCount - The largest chunk size in bytes, as a `bigint`. Use
   *   a positive value such as `64n * 1024n`; `0n` returns an empty chunk and
   *   does not move `position`.
   * @returns The bytes and their offset.
   * @throws `[file-toolkit/invalid-operation]` after `close()`.
   * @throws `[file-toolkit/resource-limit]` when `maxByteCount` is above the
   *   platform limit. iOS: `2n ** 63n - 1n`. Android: `2_147_483_647n`.
   */
  read(maxByteCount: UInt64): Promise<ReadChunk>
  /**
   * Set `position` to an absolute byte offset.
   *
   * @param offset - The byte offset from the start of the file, as a `bigint`.
   * @throws `[file-toolkit/invalid-operation]` after `close()`.
   * @throws `[file-toolkit/resource-limit]` (Android) when `offset` is above
   *   `2n ** 63n - 1n`.
   */
  seek(offset: UInt64): Promise<void>
  /** Release the file handle. A second call does nothing. */
  close(): void
}
