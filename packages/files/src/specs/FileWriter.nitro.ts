import type { HybridObject, UInt64 } from 'react-native-nitro-modules'
import type { FileInfo } from '../types/FileInfo'
import type { FileLocation } from '../types/FileLocation'

/**
 * A staged binary write, from `FileSystem.openWriter`.
 *
 * Bytes go to a staging file next to the destination. The destination
 * changes only at `commit()`. Await each call before the next one.
 *
 * After `commit()`, `abort()` or `close()`, the writer is finished: `write`,
 * `flush` and `commit` reject with `[file-toolkit/invalid-operation]`.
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
 *   await writer.write(new Uint8Array([1, 2, 3]).buffer)
 *   await writer.commit()
 * } catch (error) {
 *   await writer.abort()
 *   throw error
 * } finally {
 *   writer.close()
 * }
 * ```
 */
export interface FileWriter
  extends HybridObject<{ ios: 'swift'; android: 'kotlin' }> {
  /** The file that `commit()` installs. */
  readonly destination: FileLocation
  /**
   * The byte offset in the staging file, as a `bigint`. It starts at `0n`, or
   * at the size of the existing file for `mode: 'append'`.
   */
  readonly position: UInt64
  /**
   * Write bytes at `position`, then move `position` past them. The bytes are
   * copied, so you can reuse the buffer after the call returns.
   *
   * @param data - The bytes to write.
   * @throws `[file-toolkit/invalid-operation]` when the writer is finished.
   */
  write(data: ArrayBuffer): Promise<void>
  /**
   * Sync the staging file to storage. It does not change the destination.
   *
   * @throws `[file-toolkit/invalid-operation]` when the writer is finished.
   */
  flush(): Promise<void>
  /**
   * Sync and close the staging file, then install it at the destination.
   *
   * @returns The metadata of the destination.
   * @throws `[file-toolkit/invalid-operation]` when the writer is finished,
   *   when `mode` is `'create-new'` and the destination exists, or when an
   *   atomic install is not possible and `atomicity` is `'required'`. After a
   *   failed commit, call `abort()` to remove the staging file.
   */
  commit(): Promise<FileInfo>
  /**
   * Close the writer and remove the staging file. The destination does not
   * change. After `commit()`, it does nothing.
   */
  abort(): Promise<void>
  /**
   * Close the handle. Before `commit()`, it also removes the staging file.
   * A second call does nothing.
   *
   * @remarks
   * iOS: after a failed `commit()`, `close()` does not remove the staging
   * file. Call `abort()` for that.
   */
  close(): void
}
