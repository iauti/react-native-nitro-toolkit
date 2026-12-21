import Foundation

extension String {
  /// The last path component of a `file://` URI or an absolute path, percent-decoded and otherwise
  /// as the caller wrote it. The file system can give the same name in another Unicode normalization:
  /// Foundation's file system representation decomposes names (NFD), and APFS keeps the bytes a file
  /// was created with.
  var mediaUriFileName: String? {
    let isPath = hasPrefix("/")
    var path = Substring(self)
    if !isPath, let end = path.firstIndex(where: { $0 == "?" || $0 == "#" }) {
      path = path[..<end]
    }
    while path.hasSuffix("/") {
      path = path.dropLast()
    }
    guard let slash = path.lastIndex(of: "/") else { return nil }
    let component = String(path[path.index(after: slash)...])
    let name = isPath ? component : component.removingPercentEncoding
    return name?.isEmpty == false ? name : nil
  }
}
