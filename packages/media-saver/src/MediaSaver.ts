import { NitroModules } from 'react-native-nitro-modules'
import type { MediaLibraryWriter } from './specs/MediaLibraryWriter.nitro'

/**
 * Saves files to Photos on iOS and to MediaStore on Android. See
 * {@link MediaLibraryWriter} for the method.
 *
 * The import throws when the app binary does not contain the native code:
 * rebuild the app after you install the package. Expo Go is not supported.
 *
 * @example
 * ```ts
 * import { MediaSaver } from '@nitro-toolkit/media-saver'
 *
 * const id = await MediaSaver.saveFile({ uri, collection: 'images' })
 * ```
 */
export const MediaSaver =
  NitroModules.createHybridObject<MediaLibraryWriter>('MediaLibraryWriter')
