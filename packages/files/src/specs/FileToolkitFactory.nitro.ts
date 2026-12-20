import type { HybridObject } from 'react-native-nitro-modules'
import type { FileSystem } from './FileSystem.nitro'

/** The root object of this package. The `FileToolkit` export implements it. */
export interface FileToolkitFactory
  extends HybridObject<{ ios: 'swift'; android: 'kotlin' }> {
  /** Return the filesystem. The native object is made on the first call and cached. */
  getFileSystem(): FileSystem
}
