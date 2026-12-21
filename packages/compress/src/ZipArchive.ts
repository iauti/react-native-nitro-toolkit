import { NitroModules } from 'react-native-nitro-modules'
import type { ZipArchiver } from './specs/ZipArchiver.nitro'

/**
 * Creates and extracts ZIP archives. See {@link ZipArchiver} for the methods.
 *
 * The import throws when the app binary does not contain the native code:
 * rebuild the app after you install the package. Expo Go is not supported.
 *
 * @example
 * ```ts
 * import { ZipArchive } from '@nitro-toolkit/compress'
 *
 * const zip = await ZipArchive.create({
 *   source: 'file:///…/Documents/reports',
 *   destination: 'file:///…/Caches/reports.zip',
 *   collision: 'replace',
 * })
 * ```
 */
export const ZipArchive =
  NitroModules.createHybridObject<ZipArchiver>('ZipArchiver')
