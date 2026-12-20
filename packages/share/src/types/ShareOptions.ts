export interface ShareFilesOptions {
  /** `file://` URIs or absolute paths; on Android also `content://` URIs. At least one. */
  readonly uris: string[]
  /** Title of the share sheet. Android only. */
  readonly title?: string
  /** Subject for targets that have one, such as mail apps. */
  readonly subject?: string
}

/**
 * - `completed`: the person finished an action. iOS only.
 * - `dismissed`: the person closed the sheet or cancelled the action. iOS only.
 * - `unknown`: the sheet is open. Android does not report what happens next.
 */
export type ShareOutcome = 'completed' | 'dismissed' | 'unknown'

export interface OpenFileOptions {
  /** `file://` URI or absolute path; on Android also a `content://` URI. */
  readonly uri: string
  /** Overrides the type that the file extension gives. */
  readonly mimeType?: string
}
