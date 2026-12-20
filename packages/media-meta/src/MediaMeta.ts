import { NitroModules } from 'react-native-nitro-modules'
import type { MediaInspector } from './specs/MediaInspector.nitro'

/**
 * Reads metadata of media files and media-library assets.
 *
 * It is created when this module is imported, so the import throws when the
 * app binary does not contain the native code.
 */
export const MediaMeta =
  NitroModules.createHybridObject<MediaInspector>('MediaInspector')
