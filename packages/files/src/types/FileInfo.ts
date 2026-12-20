import type { FileLocation } from './FileLocation'
import type { UInt64 } from 'react-native-nitro-modules'

/**
 * The type of a filesystem entry. Metadata calls do not follow a symbolic
 * link: a link reports `'symbolic-link'`, not the kind of its target.
 */
export type FileKind = 'file' | 'directory' | 'symbolic-link'

/**
 * Metadata of one filesystem entry. `stat` and `list` return it, and so does
 * every call that creates or changes an entry.
 */
export interface FileInfo {
  /** The type of the entry. */
  readonly kind: FileKind
  /**
   * The location of the entry. Its `origin` is always `'uri'`, also when the
   * input was a managed location.
   */
  readonly location: FileLocation
  /** The last path component, for example `'report.pdf'`. */
  readonly name: string
  /**
   * The file size in bytes, as a `bigint`. Present only when `kind` is
   * `'file'`. It is not a directory size.
   */
  readonly byteCount?: UInt64
  /**
   * The location that a symbolic link points to. Present only when `kind` is
   * `'symbolic-link'`. The target can be missing.
   */
  readonly symbolicLinkTarget?: FileLocation
  /**
   * The creation time.
   *
   * @remarks
   * iOS: present when the file system records it. Android: always missing.
   */
  readonly createdAt?: Date
  /**
   * The last modification time.
   *
   * @remarks
   * Android: whole-second precision, and missing below API 26.
   */
  readonly modifiedAt?: Date
}
