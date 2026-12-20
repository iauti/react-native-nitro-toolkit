/** Input of `FileSharer.shareFiles`. */
export interface ShareFilesOptions {
  /**
   * The files to share. At least one.
   *
   * @remarks
   * iOS: `file://` URIs or absolute paths of existing files.
   * Android: also `content://` URIs. A `file://` URI or path must be inside
   * the storage that the package's `FileProvider` covers (see the README).
   */
  readonly uris: string[]
  /**
   * Title of the share sheet.
   *
   * @remarks
   * iOS: ignored. Android: shown at the top of the app chooser.
   */
  readonly title?: string
  /**
   * Subject for targets that have one, such as mail apps. Other targets
   * ignore it.
   */
  readonly subject?: string
}

/**
 * What the person did with the share sheet.
 *
 * - `completed`: the person finished an action. iOS only.
 * - `dismissed`: the person closed the sheet or cancelled the action. iOS only.
 * - `unknown`: the sheet is open. Android always resolves with this value,
 *   because it does not report what happens next.
 */
export type ShareOutcome = 'completed' | 'dismissed' | 'unknown'

/** Input of `FileSharer.openFile`. */
export interface OpenFileOptions {
  /**
   * The file to open.
   *
   * @remarks
   * iOS: a `file://` URI or absolute path of an existing file.
   * Android: also a `content://` URI. A `file://` URI or path must be inside
   * the storage that the package's `FileProvider` covers (see the README).
   */
  readonly uri: string
  /**
   * MIME type of the file, for example `application/pdf`. When it is missing,
   * the type comes from the file extension (on Android, from the content
   * provider for a `content://` URI).
   */
  readonly mimeType?: string
}
