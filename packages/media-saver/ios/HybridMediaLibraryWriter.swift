import NitroModules
import Photos

final class HybridMediaLibraryWriter: HybridMediaLibraryWriterSpec {
  func saveFile(options: SaveFileOptions) throws -> Promise<String> {
    let url = try URL.existingFile(fromUri: options.uri)
    let type: PHAssetResourceType
    switch options.collection {
    case .images: type = .photo
    case .videos: type = .video
    case .audio, .downloads:
      throw MediaSaverError.unsupported("Photos accepts only images and videos")
    }
    if options.album?.isEmpty == true {
      throw MediaSaverError.invalidAlbum("album must not be empty")
    }
    return Promise.async {
      try await PhotoLibraryAccess.request(forAlbum: options.album != nil)
      return try await Self.save(url, as: type, album: options.album)
    }
  }

  private static func save(_ url: URL, as type: PHAssetResourceType, album: String?) async throws -> String {
    var identifier: String?
    do {
      try await PHPhotoLibrary.shared().performChanges {
        let request = PHAssetCreationRequest.forAsset()
        request.addResource(with: type, fileURL: url, options: nil)
        guard let asset = request.placeholderForCreatedAsset else { return }
        identifier = asset.localIdentifier
        if let album {
          albumRequest(for: album)?.addAssets([asset] as NSArray)
        }
      }
    } catch {
      throw MediaSaverError.unsupported("Photos did not accept the file: \(error.localizedDescription)")
    }
    guard let identifier else { throw MediaSaverError.io("Photos did not return the new item") }
    return identifier
  }

  private static func albumRequest(for title: String) -> PHAssetCollectionChangeRequest? {
    let options = PHFetchOptions()
    options.predicate = NSPredicate(format: "title = %@", title)
    let albums = PHAssetCollection.fetchAssetCollections(with: .album, subtype: .albumRegular, options: options)
    guard let album = albums.firstObject else {
      return PHAssetCollectionChangeRequest.creationRequestForAssetCollection(withTitle: title)
    }
    return PHAssetCollectionChangeRequest(for: album)
  }
}
