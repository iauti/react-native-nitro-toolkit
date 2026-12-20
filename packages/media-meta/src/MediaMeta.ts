import { NitroModules } from 'react-native-nitro-modules'
import type { MediaInspector } from './specs/MediaInspector.nitro'

/**
 * Reads metadata of media files and media-library assets. This is the
 * package's single entry point.
 *
 * The native object is created when this module is imported. The import
 * throws when the app binary does not contain the native code (Expo Go, or a
 * build made before the package was installed). In Jest, mock the package.
 *
 * @example
 * ```ts
 * import { MediaMeta } from '@nitro-toolkit/media-meta'
 *
 * const info = await MediaMeta.inspect('file:///path/to/photo.heic')
 * console.log(info.kind, info.byteCount, info.image?.width)
 * ```
 *
 * @see {@linkcode MediaInspector.inspect}
 * @see {@linkcode MediaInspector.inspectLibraryAsset}
 */
export const MediaMeta =
  NitroModules.createHybridObject<MediaInspector>('MediaInspector')
