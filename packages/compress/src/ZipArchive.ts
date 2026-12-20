import { NitroModules } from 'react-native-nitro-modules'
import type { ZipArchiver } from './specs/ZipArchiver.nitro'

/** Creates and extracts ZIP archives. The import throws when the app does not contain the native code. */
export const ZipArchive =
  NitroModules.createHybridObject<ZipArchiver>('ZipArchiver')
