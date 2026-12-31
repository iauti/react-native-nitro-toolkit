import type { HybridObject } from 'react-native-nitro-modules'
import type { CompressedVideo } from '../types/CompressedVideo'
import type { ListenerSubscription } from '../types/ListenerSubscription'

/**
 * One compression of one video. Create it with
 * `Video.createCompression`, then call
 * {@linkcode VideoCompression.start}.
 */
export interface VideoCompression
  extends HybridObject<{ ios: 'swift'; android: 'kotlin' }> {
  /** The part that is done, from 0 to 1. */
  readonly progress: number
  /**
   * Starts the compression. Call it once.
   *
   * @returns The written file.
   * @throws `[video/not-found]` when the source does not exist.
   * @throws `[video/unsupported]` when no reader or decoder on this device can
   *   read the source.
   * @throws `[video/failed]` when the compression stops with an error. The
   *   output file is deleted.
   * @throws `[video/cancelled]` when {@linkcode VideoCompression.cancel} stops
   *   it. The output file is deleted.
   * @throws `[video/invalid-state]` when it was started before.
   *
   * @remarks
   * iOS: the compression holds a background task, so it continues for the
   * time iOS gives after the app goes to the background.
   * Android: the app must keep the process alive itself (a foreground
   * service) when it compresses in the background.
   */
  start(): Promise<CompressedVideo>
  /**
   * Stops the compression. The Promise of `start` rejects with
   * `[video/cancelled]`. Before `start`, and after it settles, this does
   * nothing.
   */
  cancel(): void
  /**
   * Calls `listener` while the compression runs, with the part that is done,
   * from 0 to 1. Calls come at most every 100 ms, on a native thread.
   */
  addOnProgressListener(
    listener: (progress: number) => void
  ): ListenerSubscription
}
