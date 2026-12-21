import Foundation
import NitroModules
import UniformTypeIdentifiers

final class HybridMediaInspector: HybridMediaInspectorSpec {
  /// Bounds threads, open files and memory for `Promise.all` over a gallery. Android uses the same number.
  private static let maxConcurrentReads = 4
  private static let ioQueue: OperationQueue = {
    let queue = OperationQueue()
    queue.name = "com.margelo.nitro.mediameta.io"
    queue.qualityOfService = .userInitiated
    queue.maxConcurrentOperationCount = maxConcurrentReads
    return queue
  }()
  private static let libraryQueue = DispatchQueue(
    label: "com.margelo.nitro.mediameta.library",
    qos: .userInitiated
  )

  func inspect(uri: String) throws -> Promise<MediaInfo> {
    Promise.async {
      let url = try URL.fromMediaUri(uri)
      let scoped = url.startAccessingSecurityScopedResource()
      defer { if scoped { url.stopAccessingSecurityScopedResource() } }

      // One hop reads the attributes and the details for images and MP4/MOV, the common cases.
      let (file, fastDetails) = try await Self.ioQueue.perform {
        let file = try FileAttributes(url: url)
        let isImage = file.contentType?.conforms(to: .image) == true
        return (file, isImage ? ImageMetadataReader.read(url) : MediaDetails.fromContainer(url))
      }
      let details: MediaDetails
      if let fastDetails {
        details = fastDetails
      } else {
        details = try await MediaDetails.read(url, contentType: file.contentType, on: Self.ioQueue)
      }
      return MediaInfo(
        uri: uri,
        // As the caller spelled it: the file system can return another Unicode normalization.
        name: uri.mediaUriFileName ?? file.name,
        mimeType: file.contentType?.preferredMIMEType,
        byteCount: file.byteCount,
        modifiedAt: file.modifiedAt,
        kind: details.kind,
        capturedAt: details.capturedAt,
        location: details.location,
        durationMs: details.durationMs,
        bitRate: details.bitRate,
        image: details.image,
        video: details.video,
        audio: details.audio,
        tags: details.tags
      )
    }
  }

  func inspectLibraryAsset(id: String) throws -> Promise<LibraryAssetInfo?> {
    Promise.parallel(Self.libraryQueue) {
      try LibraryAssetReader.read(id: id)
    }
  }
}
