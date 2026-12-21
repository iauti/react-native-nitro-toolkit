import { Platform } from 'react-native'
import { NitroModules } from 'react-native-nitro-modules'
import { withNulSafeText } from './nulSafeText'
import type { FileToolkitFactory } from './specs/FileToolkitFactory.nitro'

const factory =
  NitroModules.createHybridObject<FileToolkitFactory>('FileToolkitFactory')

/**
 * The entry point of this package. Call `FileToolkit.getFileSystem()`.
 *
 * It is created when this module is imported, so the import throws when the
 * app binary does not contain the native code.
 */
export const FileToolkit: FileToolkitFactory =
  Platform.OS === 'android' ? withNulSafeText(factory) : factory
