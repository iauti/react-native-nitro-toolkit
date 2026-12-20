import type { HybridObject, UInt64 } from 'react-native-nitro-modules'
import type { FileLocation } from '../types/FileLocation'
import type { ReadChunk } from '../types/FileOptions'

/**
 * An open file for chunked reads, from `FileSystem.openReader`. Await each call
 * before the next one, and call `close()` when done. Calls after `close()` reject.
 */
export interface FileReader
  extends HybridObject<{ ios: 'swift'; android: 'kotlin' }> {
  /** The file that this reader reads. */
  readonly location: FileLocation
  /** The current byte offset. It starts at 0. */
  readonly position: UInt64
  /**
   * Read up to `maxByteCount` bytes from `position`, then move `position` past
   * them. A chunk can be shorter than asked. End of file is the size of the
   * file when it was opened.
   */
  read(maxByteCount: UInt64): Promise<ReadChunk>
  /** Set `position` to an absolute byte offset. */
  seek(offset: UInt64): Promise<void>
  /** Release the file handle. A second call does nothing. */
  close(): void
}
