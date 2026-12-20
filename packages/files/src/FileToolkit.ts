import { NitroModules } from 'react-native-nitro-modules'
import type { FileToolkitFactory } from './specs/FileToolkitFactory.nitro'

/**
 * The entry point of this package. Call `FileToolkit.getFileSystem()`.
 *
 * It is created when this module is imported, so the import throws when the
 * app binary does not contain the native code.
 */
export const FileToolkit =
  NitroModules.createHybridObject<FileToolkitFactory>(
    'FileToolkitFactory',
  )
