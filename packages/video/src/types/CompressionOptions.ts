/**
 * What to compress, and the size and bit rate of the result.
 *
 * The output is always an MP4 file with H.264 video and AAC audio.
 */
export interface CompressionOptions {
  /**
   * The video to read. Both platforms accept `file://` URIs and absolute
   * paths. Android also accepts `content://` URIs.
   */
  sourceUri: string
  /**
   * Where to write the MP4 file, as a `file://` URI or an absolute path. An
   * existing file is replaced. When absent, the file goes to a new name in
   * the app's cache folder.
   */
  outputUri?: string
  /**
   * The largest width or height of the result, in pixels. A larger source is
   * scaled down to it, and keeps its aspect ratio. A smaller source keeps
   * its size. When absent, the size does not change.
   */
  maxSize?: number
  /** The target video bit rate, in bits per second. */
  bitRate: number
}
