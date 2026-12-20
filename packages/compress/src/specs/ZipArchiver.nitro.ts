import type { HybridObject } from 'react-native-nitro-modules'
import type {
  CreatedZip,
  CreateZipOptions,
  ExtractedFiles,
  ExtractZipOptions,
} from '../types/ZipOptions'

export interface ZipArchiver
  extends HybridObject<{ ios: 'c++'; android: 'c++' }> {
  /** Compresses a file, or the contents of a directory. Symbolic links are skipped. */
  create(options: CreateZipOptions): Promise<CreatedZip>
  /**
   * Extracts all files. The content is first written next to `destination`, so
   * a damaged archive does not change `destination`.
   */
  extract(options: ExtractZipOptions): Promise<ExtractedFiles>
}
