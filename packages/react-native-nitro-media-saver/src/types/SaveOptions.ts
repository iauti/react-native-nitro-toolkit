/** iOS supports `images` and `videos`; the Photos library has no place for other files. */
export type MediaCollection = 'images' | 'videos' | 'audio' | 'downloads'

export interface SaveFileOptions {
  /** `file://` URI or absolute path; on Android also a `content://` URI. The file is copied. */
  readonly uri: string
  readonly collection: MediaCollection
  /**
   * Album in Photos, or subfolder of the collection on Android. It is created
   * if it is missing. On iOS this needs full access to the Photos library.
   */
  readonly album?: string
}
