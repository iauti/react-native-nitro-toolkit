import { NitroModules } from 'react-native-nitro-modules'
import type { VideoCompressor } from './specs/VideoCompressor.nitro'

/**
 * Compresses video files. This is the package's single entry point.
 *
 * The native object is created when this module is imported. The import
 * throws when the app binary does not contain the native code (Expo Go, or a
 * build made before the package was installed). In Jest, mock the package.
 *
 * @see {@linkcode VideoCompressor.createCompression}
 */
export const Video =
  NitroModules.createHybridObject<VideoCompressor>('VideoCompressor')
