import NitroModules

enum ShareError {
  static func invalidUri(_ message: String) -> RuntimeError { RuntimeError("[share/invalid-uri] \(message)") }
  static func notFound(_ message: String) -> RuntimeError { RuntimeError("[share/not-found] \(message)") }
  static func noApp(_ message: String) -> RuntimeError { RuntimeError("[share/no-app] \(message)") }
  static func unavailable(_ message: String) -> RuntimeError { RuntimeError("[share/unavailable] \(message)") }
}
