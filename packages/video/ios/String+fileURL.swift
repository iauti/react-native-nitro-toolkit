import Foundation

extension String {
  /// A `file://` URI or an absolute path.
  func fileURL(role: String) throws -> URL {
    if hasPrefix("/") { return URL(fileURLWithPath: self) }
    if let url = URL(string: self), url.isFileURL, !url.path.isEmpty { return url }
    throw VideoError.invalidUri("\(role) must be a file:// URI or an absolute path: \(self)")
  }
}
