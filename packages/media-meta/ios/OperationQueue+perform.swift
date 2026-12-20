import Foundation

extension OperationQueue {
  /// Runs blocking work on this queue so it does not hold one of Swift concurrency's few threads.
  func perform<T>(_ work: @escaping () throws -> T) async throws -> T {
    try await withCheckedThrowingContinuation { continuation in
      self.addOperation { continuation.resume(with: Result { try work() }) }
    }
  }
}
