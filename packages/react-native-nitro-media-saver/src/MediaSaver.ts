import { NitroModules } from 'react-native-nitro-modules'
import type { MediaLibraryWriter } from './specs/MediaLibraryWriter.nitro'

/** Saves files to Photos and MediaStore. The import throws when the app does not contain the native code. */
export const MediaSaver =
  NitroModules.createHybridObject<MediaLibraryWriter>('MediaLibraryWriter')
