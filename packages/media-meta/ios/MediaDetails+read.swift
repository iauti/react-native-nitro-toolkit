import Foundation
import UniformTypeIdentifiers

extension MediaDetails {
  /// The fallback after the fast readers: callers already ran ``ImageMetadataReader`` on images
  /// and ``fromContainer(_:)`` on everything else. Audiovisual types go to AVFoundation;
  /// unknown types try ImageIO, then AVFoundation.
  /// ImageIO blocks, so it runs on `queue`; AVFoundation's `load` is already asynchronous.
  static func read(_ url: URL, contentType: UTType?, on queue: OperationQueue) async throws -> MediaDetails {
    if contentType?.conforms(to: .image) == true {
      return .unknown
    }
    if contentType?.conforms(to: .audiovisualContent) == true {
      do {
        return try await AVMetadataReader.read(url)
      } catch {
        throw MediaMetaError.unreadable(error.localizedDescription)
      }
    }
    if let image = try await queue.perform({ ImageMetadataReader.read(url) }) {
      return image
    }
    return (try? await AVMetadataReader.read(url)) ?? .unknown
  }
}
