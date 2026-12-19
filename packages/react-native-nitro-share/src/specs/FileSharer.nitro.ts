import type { HybridObject } from 'react-native-nitro-modules'
import type {
  OpenFileOptions,
  ShareFilesOptions,
  ShareOutcome,
} from '../types/ShareOptions'

export interface FileSharer
  extends HybridObject<{ ios: 'swift'; android: 'kotlin' }> {
  /** Opens the system share sheet. */
  shareFiles(options: ShareFilesOptions): Promise<ShareOutcome>
  /**
   * Opens a file: in the app that the person chooses on Android, in a preview
   * with a share button on iOS. Resolves when the app or the preview opens.
   */
  openFile(options: OpenFileOptions): Promise<void>
}
