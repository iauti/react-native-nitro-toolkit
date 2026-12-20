import Foundation

extension URL {
  /// Accepts `file://` URIs and absolute paths; everything else is rejected.
  static func fromMediaUri(_ uri: String) throws -> URL {
    if uri.hasPrefix("/") {
      return URL(fileURLWithPath: uri)
    }
    guard let url = URL(string: uri), url.isFileURL else {
      throw MediaMetaError.invalidUri("only file:// URIs and absolute paths can be inspected on iOS")
    }
    return url
  }
}
