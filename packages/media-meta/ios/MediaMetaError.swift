import NitroModules

enum MediaMetaError {
  private static let prefix = "media-meta"

  static func invalidUri(_ message: String) -> RuntimeError { make(.invalidUri, message) }
  static func notFound(_ message: String) -> RuntimeError { make(.notFound, message) }
  static func permission(_ message: String) -> RuntimeError { make(.permission, message) }
  static func unreadable(_ message: String) -> RuntimeError { make(.unreadable, message) }

  private static func make(_ code: MediaMetaErrorCode, _ message: String) -> RuntimeError {
    RuntimeError("[\(prefix)/\(code.rawValue)] \(message)")
  }
}
