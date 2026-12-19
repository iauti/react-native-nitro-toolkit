import NitroModules

enum MediaSaverError {
  static func invalidUri(_ message: String) -> RuntimeError { RuntimeError("[media-saver/invalid-uri] \(message)") }
  static func notFound(_ message: String) -> RuntimeError { RuntimeError("[media-saver/not-found] \(message)") }
  static func invalidAlbum(_ message: String) -> RuntimeError { RuntimeError("[media-saver/invalid-album] \(message)") }
  static func permission(_ message: String) -> RuntimeError { RuntimeError("[media-saver/permission] \(message)") }
  static func unsupported(_ message: String) -> RuntimeError { RuntimeError("[media-saver/unsupported] \(message)") }
  static func io(_ message: String) -> RuntimeError { RuntimeError("[media-saver/io] \(message)") }
}
