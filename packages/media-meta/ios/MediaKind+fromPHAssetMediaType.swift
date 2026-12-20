import Photos

extension MediaKind {
  static func fromPHAssetMediaType(_ type: PHAssetMediaType) -> MediaKind {
    switch type {
    case .image: return .image
    case .video: return .video
    case .audio: return .audio
    default: return .unknown
    }
  }
}
