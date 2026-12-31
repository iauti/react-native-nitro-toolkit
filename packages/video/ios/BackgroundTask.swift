import UIKit

/// Asks iOS for time to finish when the app goes to the background. `end` is safe to call
/// more than once, and from any thread.
final class BackgroundTask {
  private let lock = NSLock()
  private var id = UIBackgroundTaskIdentifier.invalid

  init(name: String) {
    // beginBackgroundTask may be called from any thread.
    id = UIApplication.shared.beginBackgroundTask(withName: name) { [weak self] in self?.end() }
  }

  func end() {
    lock.lock()
    let current = id
    id = .invalid
    lock.unlock()
    if current != .invalid { UIApplication.shared.endBackgroundTask(current) }
  }
}
