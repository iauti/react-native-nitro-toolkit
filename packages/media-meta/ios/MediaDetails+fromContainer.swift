import Foundation
import NitroModules

extension MediaDetails {
  /// Reads an MP4, MOV, M4A or 3GP header with the shared C++ reader, without AVFoundation.
  /// Returns `nil` when the reader does not understand the file.
  static func fromContainer(_ url: URL) -> MediaDetails? {
    let fd = url.withUnsafeFileSystemRepresentation { path in
      path.map { open($0, O_RDONLY | O_CLOEXEC) } ?? -1
    }
    guard fd >= 0 else { return nil }
    defer { close(fd) }
    guard let info = margelo.nitro.mediameta.readContainerMediaInfo(fd).value else { return nil }
    return MediaDetails(
      kind: info.kind,
      capturedAt: info.capturedAt,
      location: info.location,
      durationMs: info.durationMs,
      bitRate: info.bitRate,
      video: info.video,
      audio: info.audio,
      tags: info.tags
    )
  }
}
