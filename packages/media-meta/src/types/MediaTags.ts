/**
 * Descriptive text embedded in the file: music tags (ID3, iTunes, QuickTime
 * user data) and the capturing device from EXIF or QuickTime metadata.
 *
 * Every field is optional because most files carry only a few of them. On
 * Android, `make`, `model` and `software` are missing for audio and video files
 * that the platform reader reads (fragmented MP4, MKV, WebM, MP3).
 *
 * @see `MediaInfo.tags`
 */
export interface MediaTags {
  /** Title of the song or video. */
  readonly title?: string
  /** Performer of a song, or the photographer from EXIF. */
  readonly artist?: string
  /** Album of a song. */
  readonly album?: string
  /** Camera or phone manufacturer, such as `Apple`. */
  readonly make?: string
  /** Camera or phone model, such as `iPhone 15 Pro`. */
  readonly model?: string
  /** Software that wrote the file, such as an OS version or an editor. */
  readonly software?: string
}
