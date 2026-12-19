import Photos
import UniformTypeIdentifiers

/// Reads a `PHAsset` row from the Photos database; the asset's file is never opened.
enum LibraryAssetReader {
  private static let millisPerSecond = 1000.0
  /// `expo-media-library` and React Native's camera roll prefix local identifiers with this scheme.
  private static let photosUriPrefix = "ph://"

  /// The file the user added. Its name survives an edit; the rendered file has a generic one.
  private static let originalTypes: [PHAssetResourceType] = [.photo, .video, .audio]
  /// The rendered file of an edited asset first, then the original: the asset's
  /// dimensions and duration describe the current (edited) version.
  private static let currentTypes: [PHAssetResourceType] = [.fullSizePhoto, .fullSizeVideo] + originalTypes

  /// `id` is a local identifier, alone or as a `ph://` URI.
  static func read(id: String) throws -> LibraryAssetInfo? {
    let localIdentifier = id.hasPrefix(photosUriPrefix) ? String(id.dropFirst(photosUriPrefix.count)) : id
    let status = PHPhotoLibrary.authorizationStatus(for: .readWrite)
    guard status == .authorized || status == .limited else {
      throw MediaMetaError.permission("photo library access is not granted")
    }
    guard let asset = PHAsset.fetchAssets(withLocalIdentifiers: [localIdentifier], options: nil).firstObject else {
      return nil
    }
    let resources = PHAssetResource.assetResources(for: asset)
    let current = firstResource(in: resources, of: currentTypes)
    let original = firstResource(in: resources, of: originalTypes)
    let hasDuration = asset.mediaType == .video || asset.mediaType == .audio
    return LibraryAssetInfo(
      id: id,
      kind: MediaKind.fromPHAssetMediaType(asset.mediaType),
      name: original?.originalFilename,
      mimeType: current.flatMap { UTType($0.uniformTypeIdentifier)?.preferredMIMEType },
      byteCount: current?.fileSize,
      displayWidth: Double(asset.pixelWidth),
      displayHeight: Double(asset.pixelHeight),
      durationMs: hasDuration ? asset.duration * millisPerSecond : nil,
      capturedAt: asset.creationDate,
      modifiedAt: asset.modificationDate,
      location: asset.location.map(GeoLocation.fromCLLocation),
      isFavorite: asset.isFavorite
    )
  }

  private static func firstResource(
    in resources: [PHAssetResource], of types: [PHAssetResourceType]
  ) -> PHAssetResource? {
    for type in types {
      if let resource = resources.first(where: { $0.type == type }) {
        return resource
      }
    }
    return resources.first
  }
}
