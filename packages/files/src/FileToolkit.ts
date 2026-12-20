import { NitroModules } from 'react-native-nitro-modules'
import type { FileToolkitFactory } from './specs/FileToolkitFactory.nitro'

/**
 * The entry point of this package. Call `FileToolkit.getFileSystem()` to get
 * the `FileSystem`.
 *
 * The native object is created when this module is imported. The import
 * throws when the app binary does not contain the native code (Expo Go, Node,
 * Jest, or an app that was not rebuilt after install).
 *
 * @example
 * ```ts
 * import { FileToolkit } from '@nitro-toolkit/files'
 *
 * const files = FileToolkit.getFileSystem()
 * const note = files.location('documents', 'notes/hello.txt')
 * await files.writeText({
 *   destination: note,
 *   text: 'Hello',
 *   encoding: 'utf-8',
 *   mode: 'replace',
 *   atomicity: 'required',
 *   createParentDirectories: true,
 * })
 * ```
 */
export const FileToolkit =
  NitroModules.createHybridObject<FileToolkitFactory>(
    'FileToolkitFactory',
  )
