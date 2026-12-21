import type { HybridObject } from 'react-native-nitro-modules'
import type { FileSystem } from './FileSystem.nitro'

/** The root native object of this package. The `FileToolkit` export implements it. */
export interface FileToolkitFactory
  extends HybridObject<{ ios: 'swift'; android: 'kotlin' }> {
  /**
   * Return the filesystem. The first call creates the native object; later
   * calls return the same instance.
   *
   * @example
   * ```ts
   * import { FileToolkit } from '@nitro-toolkit/files'
   *
   * const files = FileToolkit.getFileSystem()
   * ```
   */
  getFileSystem(): FileSystem
}
