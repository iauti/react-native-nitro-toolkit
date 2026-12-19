import type { HybridObject } from 'react-native-nitro-modules'
import type { SaveFileOptions } from '../types/SaveOptions'

export interface MediaLibraryWriter
  extends HybridObject<{ ios: 'swift'; android: 'kotlin' }> {
  /**
   * Copies a file to Photos or MediaStore, and asks for the permission on iOS.
   * Resolves with the id of the new item: a `PHAsset` local identifier on iOS,
   * a `content://` URI on Android.
   */
  saveFile(options: SaveFileOptions): Promise<string>
}
