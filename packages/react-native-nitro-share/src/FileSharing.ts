import { NitroModules } from 'react-native-nitro-modules'
import type { FileSharer } from './specs/FileSharer.nitro'

/** Shares and opens files. The import throws when the app does not contain the native code. */
export const FileSharing =
  NitroModules.createHybridObject<FileSharer>('FileSharer')
