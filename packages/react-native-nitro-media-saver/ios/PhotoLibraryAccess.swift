import Photos

enum PhotoLibraryAccess {
  private static let addKey = "NSPhotoLibraryAddUsageDescription"
  private static let readWriteKey = "NSPhotoLibraryUsageDescription"

  /// Asks for the smallest permission that works: albums are visible only with full access.
  static func request(forAlbum needsAlbum: Bool) async throws {
    // iOS stops the app when it asks for access without this text.
    let key = needsAlbum ? readWriteKey : addKey
    guard Bundle.main.object(forInfoDictionaryKey: key) != nil else {
      throw MediaSaverError.permission("\(key) is missing in Info.plist")
    }
    let status = await PHPhotoLibrary.requestAuthorization(for: needsAlbum ? .readWrite : .addOnly)
    guard status == .authorized || (status == .limited && !needsAlbum) else {
      throw MediaSaverError.permission("the person did not allow access to Photos")
    }
  }
}
