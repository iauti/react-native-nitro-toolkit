import NitroModules

enum VideoError {
  static func invalidUri(_ message: String) -> RuntimeError { RuntimeError("[video/invalid-uri] \(message)") }
  static func invalidOptions(_ message: String) -> RuntimeError { RuntimeError("[video/invalid-options] \(message)") }
  static func invalidState(_ message: String) -> RuntimeError { RuntimeError("[video/invalid-state] \(message)") }
  static func notFound(_ message: String) -> RuntimeError { RuntimeError("[video/not-found] \(message)") }
  static func unsupported(_ message: String) -> RuntimeError { RuntimeError("[video/unsupported] \(message)") }
  static func failed(_ message: String) -> RuntimeError { RuntimeError("[video/failed] \(message)") }
  static let cancelled = RuntimeError("[video/cancelled] the compression was cancelled")
}
