import type { HybridObject } from 'react-native-nitro-modules'
import type { CompressionOptions } from '../types/CompressionOptions'
import type { VideoCompression } from './VideoCompression.nitro'

/**
 * Compresses video files to MP4 with H.264 video and AAC audio. Use the
 * `Video` instance that the package exports.
 *
 * iOS uses AVFoundation. Android uses Media3 Transformer, which reads MP4,
 * MOV, 3GP, MKV, WebM, MPEG-TS, FLV and AVI files.
 */
export interface VideoCompressor
  extends HybridObject<{ ios: 'swift'; android: 'kotlin' }> {
  /**
   * Creates a compression. It does not start until you call
   * `VideoCompression.start`.
   *
   * @throws `[video/invalid-uri]` when `sourceUri` or `outputUri` is not an
   *   accepted form.
   * @throws `[video/invalid-options]` when `bitRate` or `maxSize` is not a
   *   positive number.
   *
   * @example
   * ```ts
   * const compression = Video.createCompression({
   *   sourceUri: 'file:///…/clip.mov',
   *   maxSize: 1920,
   *   bitRate: 6_000_000,
   * })
   * const subscription = compression.addOnProgressListener((p) => console.log(p))
   * const video = await compression.start()
   * subscription.remove()
   * ```
   */
  createCompression(options: CompressionOptions): VideoCompression
}
