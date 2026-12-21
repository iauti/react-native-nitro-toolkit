import { NitroModules } from 'react-native-nitro-modules'
import type { FileSharer } from './specs/FileSharer.nitro'

/**
 * Shares files with the system share sheet and opens files in other apps. See
 * {@link FileSharer} for the methods.
 *
 * The import throws when the app binary does not contain the native code:
 * rebuild the app after you install the package. Expo Go is not supported.
 *
 * @example
 * ```ts
 * import { FileSharing } from '@nitro-toolkit/share'
 *
 * await FileSharing.shareFiles({ uris: ['file:///…/Documents/report.pdf'] })
 * ```
 */
export const FileSharing =
  NitroModules.createHybridObject<FileSharer>('FileSharer')
