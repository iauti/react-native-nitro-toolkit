import Foundation

extension URL {
  /// Accepts a `file://` URI or an absolute path of an existing file.
  static func existingFile(fromUri uri: String) throws -> URL {
    let url = uri.hasPrefix("/") ? URL(fileURLWithPath: uri) : URL(string: uri)
    guard let url, url.isFileURL else {
      throw MediaSaverError.invalidUri("expected a file:// URI or an absolute path")
    }
    guard FileManager.default.fileExists(atPath: url.path) else {
      throw MediaSaverError.notFound(url.path)
    }
    return url
  }
}
