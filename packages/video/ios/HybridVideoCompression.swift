import Foundation
import NitroModules

final class HybridVideoCompression: HybridVideoCompressionSpec {
  private let transcoder: AssetTranscoder
  private let lock = NSLock()
  private var started = false
  private var running = false
  private var listeners: [UUID: (Double) -> Void] = [:]
  private var currentProgress = 0.0

  init(transcoder: AssetTranscoder) {
    self.transcoder = transcoder
  }

  var progress: Double { locked { currentProgress } }

  func start() throws -> Promise<CompressedVideo> {
    let first = locked { () -> Bool in
      defer { started = true; running = true }
      return !started
    }
    guard first else { return Promise.rejected(withError: VideoError.invalidState("start was called before")) }
    return Promise.async(.userInitiated) { [self] in
      let backgroundTask = BackgroundTask(name: "NitroVideo")
      defer {
        backgroundTask.end()
        locked { running = false }
      }
      let video = try await transcoder.run { [weak self] in self?.publish($0) }
      publish(1)
      return video
    }
  }

  func cancel() throws {
    if locked({ running }) { transcoder.cancel() }
  }

  func addOnProgressListener(listener: @escaping (Double) -> Void) throws -> ListenerSubscription {
    let id = UUID()
    locked { listeners[id] = listener }
    return ListenerSubscription(remove: { [weak self] in self?.locked { self?.listeners[id] = nil } })
  }

  private func publish(_ value: Double) {
    let snapshot = locked { () -> [(Double) -> Void] in
      currentProgress = value
      return Array(listeners.values)
    }
    snapshot.forEach { $0(value) }
  }

  private func locked<T>(_ body: () -> T) -> T {
    lock.lock()
    defer { lock.unlock() }
    return body()
  }
}
