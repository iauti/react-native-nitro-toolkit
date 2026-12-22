import Foundation
import UniformTypeIdentifiers

/// Directory-entry facts of a file: no bytes of the file are read.
struct FileAttributes {
  let name: String?
  let byteCount: Double?
  let modifiedAt: Date?
  let contentType: UTType?

  init(url: URL) throws {
    let values: URLResourceValues
    do {
      values = try url.resourceValues(forKeys: [
        .nameKey, .fileSizeKey, .contentModificationDateKey, .isRegularFileKey,
      ])
    } catch let error as NSError where error.domain == NSCocoaErrorDomain
      && (error.code == NSFileReadNoSuchFileError || error.code == NSFileNoSuchFileError) {
      throw MediaMetaError.notFound(url.path)
    } catch let error as NSError where error.domain == NSCocoaErrorDomain
      && error.code == NSFileReadNoPermissionError {
      throw MediaMetaError.permission("no read access to \(url.path)")
    } catch {
      throw MediaMetaError.unreadable(error.localizedDescription)
    }
    guard values.isRegularFile == true else {
      throw MediaMetaError.unreadable("not a regular file: \(url.path)")
    }
    // The attributes can be readable when the bytes are not.
    guard FileManager.default.isReadableFile(atPath: url.path) else {
      throw MediaMetaError.permission("no read access to \(url.path)")
    }
    name = values.name
    byteCount = values.fileSize.map(Double.init)
    modifiedAt = values.contentModificationDate
    // The type lookup is a separate read: for a type the system does not know, such as MKV,
    // it fails with a permission error although the file itself is readable.
    let systemType = try? url.resourceValues(forKeys: [.contentTypeKey]).contentType
    contentType = systemType ?? UTType(filenameExtension: url.pathExtension)
  }
}
