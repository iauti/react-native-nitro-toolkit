import type { FileLocation } from './FileLocation'
import type { UInt64 } from 'react-native-nitro-modules'

/** What a filesystem entry is. A symbolic link is not followed. */
export type FileKind = 'file' | 'directory' | 'symbolic-link'

/** Metadata of one filesystem entry. */
export interface FileInfo {
  readonly kind: FileKind
  /** The entry's location. Its `origin` is `'uri'`, also for a managed input. */
  readonly location: FileLocation
  /** The last path component. */
  readonly name: string
  /** File size in bytes. Missing for directories and symbolic links. */
  readonly byteCount?: UInt64
  /** Where a symbolic link points. */
  readonly symbolicLinkTarget?: FileLocation
  /** Creation time, when the platform records it. */
  readonly createdAt?: Date
  /** Last modification time. */
  readonly modifiedAt?: Date
}
