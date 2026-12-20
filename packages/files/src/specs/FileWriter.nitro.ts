import type { HybridObject, UInt64 } from 'react-native-nitro-modules'
import type { FileInfo } from '../types/FileInfo'
import type { FileLocation } from '../types/FileLocation'

/**
 * A staged write, from `FileSystem.openWriter`. Bytes go to a staging file;
 * the destination changes only at `commit()`. Await each call before the next
 * one. After a failed `commit()`, call `abort()` to remove the staging file.
 */
export interface FileWriter
  extends HybridObject<{ ios: 'swift'; android: 'kotlin' }> {
  /** The file that `commit()` writes. */
  readonly destination: FileLocation
  /** The byte offset in the staging file. For `append`, it starts at the size of the existing file. */
  readonly position: UInt64
  /** Write bytes at `position`, then move `position` past them. */
  write(data: ArrayBuffer): Promise<void>
  /** Sync the staging file to storage. It does not change the destination. */
  flush(): Promise<void>
  /** Sync, close and install the staging file at the destination, then resolve with its metadata. */
  commit(): Promise<FileInfo>
  /** Close the writer and remove the staging file. */
  abort(): Promise<void>
  /** Close the handle. Before `commit()`, this removes the staging file. */
  close(): void
}
