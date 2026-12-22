import Foundation

final class FileMetadataMapper {
  private let fileManager: FileManager

  init(fileManager: FileManager = .default) {
    self.fileManager = fileManager
  }

  func exists(at url: URL) -> Bool {
    (try? fileManager.attributesOfItem(atPath: url.path)) != nil
  }

  func isDirectory(at url: URL) -> Bool {
    let attributes = try? fileManager.attributesOfItem(atPath: url.path)
    return attributes?[.type] as? FileAttributeType == .typeDirectory
  }

  /// Keys that `contentsOfDirectory` and the enumerator read for every entry in one pass, so
  /// that ``info(forListed:)`` needs no further system call per entry.
  static let listingKeys: [URLResourceKey] = [
    .fileResourceTypeKey, .fileSizeKey, .creationDateKey, .contentModificationDateKey,
  ]

  func info(for url: URL) throws -> FileInfo {
    let attributes = try fileManager.attributesOfItem(atPath: url.path)
    return try makeInfo(
      url: url,
      type: attributes[.type] as? FileAttributeType,
      byteCount: (attributes[.size] as? NSNumber)?.uint64Value,
      createdAt: attributes[.creationDate] as? Date,
      modifiedAt: attributes[.modificationDate] as? Date
    )
  }

  /// The info of a URL from `contentsOfDirectory` or an enumerator that prefetched
  /// ``listingKeys``. Like ``info(for:)`` it describes the entry itself, not a link target.
  func info(forListed url: URL) throws -> FileInfo {
    let values = try url.resourceValues(forKeys: Set(Self.listingKeys))
    let type: FileAttributeType? = switch values.fileResourceType {
    case .directory?: .typeDirectory
    case .symbolicLink?: .typeSymbolicLink
    case nil: nil
    default: .typeRegular
    }
    return try makeInfo(
      url: url,
      type: type,
      byteCount: values.fileSize.map(UInt64.init),
      createdAt: values.creationDate,
      modifiedAt: values.contentModificationDate
    )
  }

  private func makeInfo(
    url: URL,
    type: FileAttributeType?,
    byteCount fileByteCount: UInt64?,
    createdAt: Date?,
    modifiedAt: Date?
  ) throws -> FileInfo {
    let kind: FileKind
    let byteCount: UInt64?
    let symbolicLinkTarget: FileLocation?

    switch type {
    case .typeDirectory:
      kind = .directory
      byteCount = nil
      symbolicLinkTarget = nil
    case .typeSymbolicLink:
      kind = .symbolicLink
      byteCount = nil
      let target = try fileManager.destinationOfSymbolicLink(atPath: url.path)
      let targetURL = target.hasPrefix("/")
        ? URL(fileURLWithPath: target)
        : url.deletingLastPathComponent().appendingPathComponent(target)
      symbolicLinkTarget = FileLocation(
        origin: .uri,
        uri: URL(fileURLWithPath: targetURL.standardizedFileURL.path).absoluteString
      )
    default:
      kind = .file
      byteCount = fileByteCount
      symbolicLinkTarget = nil
    }

    let path = url.standardizedFileURL.path
    // `URL(fileURLWithPath:)` without `isDirectory` asks the file system whether the path is a
    // directory. The kind is known here, so only a link, whose URI follows its target, asks.
    let canonicalURL = kind == .symbolicLink
      ? URL(fileURLWithPath: path)
      : URL(fileURLWithPath: path, isDirectory: kind == .directory)
    return FileInfo(
      kind: kind,
      location: FileLocation(origin: .uri, uri: canonicalURL.absoluteString),
      name: url.lastPathComponent,
      byteCount: byteCount,
      symbolicLinkTarget: symbolicLinkTarget,
      createdAt: createdAt,
      modifiedAt: modifiedAt
    )
  }
}
