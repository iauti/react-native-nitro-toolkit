/** The file that a compression wrote. */
export interface CompressedVideo {
  /** The `file://` URI of the MP4 file. */
  uri: string
  /** The size of the file, in bytes. */
  byteCount: number
  /** The width of the video as it displays, after rotation, in pixels. */
  width: number
  /** The height of the video as it displays, after rotation, in pixels. */
  height: number
  /** The duration, in milliseconds. */
  durationMs: number
}
