import type { HybridObject } from 'react-native-nitro-modules'
import type {
  OpenFileOptions,
  ShareFilesOptions,
  ShareOutcome,
} from '../types/ShareOptions'

/**
 * Shares files with the system share sheet and opens files in other apps.
 *
 * Use the `FileSharing` instance; do not create your own.
 */
export interface FileSharer
  extends HybridObject<{ ios: 'swift'; android: 'kotlin' }> {
  /**
   * Opens the system share sheet with one or more files.
   *
   * @param options - The files, and the optional title and subject.
   * @returns What the person did. On Android always `unknown`.
   * @throws `[share/invalid-uri]` when `uris` is empty, a URI has an
   *   unsupported scheme, or (Android) a file is outside the storage of the
   *   `FileProvider`.
   * @throws `[share/not-found]` when a file does not exist.
   * @throws `[share/unavailable]` when the app has no visible window (iOS),
   *   React Native is not running (Android), or the share action fails (iOS).
   *
   * @remarks
   * iOS: resolves when the sheet closes. On iPad the sheet is a popover in the
   * center of the screen. `invalid-uri` and `not-found` throw synchronously
   * from the call, so use `await` inside `try`/`catch`.
   * Android: resolves when the chooser opens. The receiving app gets read
   * access to these files only.
   *
   * @example
   * ```ts
   * const outcome = await FileSharing.shareFiles({
   *   uris: ['file:///…/Documents/report.pdf'],
   *   subject: 'Report',
   * })
   * if (outcome === 'dismissed') console.log('not shared')
   * ```
   */
  shareFiles(options: ShareFilesOptions): Promise<ShareOutcome>
  /**
   * Opens a file for viewing.
   *
   * @param options - The file, and an optional MIME type.
   * @returns Resolves when the preview or the other app opens, not when it
   *   closes.
   * @throws `[share/invalid-uri]` when the URI has an unsupported scheme, or
   *   (Android) the file is outside the storage of the `FileProvider`.
   * @throws `[share/not-found]` when the file does not exist.
   * @throws `[share/no-app]` when no app can open the file.
   * @throws `[share/unavailable]` when the app has no visible window (iOS) or
   *   React Native is not running (Android).
   *
   * @remarks
   * iOS: shows a Quick Look preview with a share button inside the app. For a
   * type without a preview, shows the list of apps that can open it.
   * `invalid-uri` and `not-found` throw synchronously from the call.
   * Android: starts the app that the person chooses for the type, with read
   * access to this file only.
   *
   * @example
   * ```ts
   * try {
   *   await FileSharing.openFile({ uri: 'file:///…/Documents/report.pdf' })
   * } catch (error) {
   *   if (getShareErrorCode(error) !== 'no-app') throw error
   *   // No installed app opens this type.
   * }
   * ```
   */
  openFile(options: OpenFileOptions): Promise<void>
}
