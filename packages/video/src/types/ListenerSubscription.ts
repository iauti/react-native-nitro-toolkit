/** Returned by an `addOn…Listener` method. */
export interface ListenerSubscription {
  /** Stops the listener. Calling it again does nothing. */
  remove: () => void
}
