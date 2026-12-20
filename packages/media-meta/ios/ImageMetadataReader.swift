import Foundation
import ImageIO

/// Reads an image's header with ImageIO. `kCGImageSourceShouldCache: false`
/// keeps ImageIO from decoding pixels; only the container and EXIF are parsed.
enum ImageMetadataReader {
  private static let noCache = [kCGImageSourceShouldCache: false] as CFDictionary

  /// Returns `nil` when ImageIO does not recognise the file as an image.
  static func read(_ url: URL) -> MediaDetails? {
    guard let source = CGImageSourceCreateWithURL(url as CFURL, noCache),
          CGImageSourceGetCount(source) > 0 else {
      return nil
    }
    // HEIC containers can hold thumbnails, depth maps or bursts before the main image.
    let index = CGImageSourceGetPrimaryImageIndex(source)
    guard let properties = CGImageSourceCopyPropertiesAtIndex(source, index, noCache) as? [CFString: Any],
          let width = properties[kCGImagePropertyPixelWidth] as? Double,
          let height = properties[kCGImagePropertyPixelHeight] as? Double else {
      return nil
    }
    let orientation = ImageOrientation(exif: properties[kCGImagePropertyOrientation] as? UInt32 ?? 1)
    let exif = properties[kCGImagePropertyExifDictionary] as? [CFString: Any] ?? [:]
    let tiff = properties[kCGImagePropertyTIFFDictionary] as? [CFString: Any] ?? [:]
    let gps = properties[kCGImagePropertyGPSDictionary] as? [CFString: Any]

    var details = MediaDetails()
    details.kind = .image
    details.image = ImageInfo(
      width: width,
      height: height,
      rotationDegrees: orientation.rotationDegrees,
      isMirrored: orientation.isMirrored
    )
    if let original = exif[kCGImagePropertyExifDateTimeOriginal] as? String {
      details.capturedAt = MetadataDates.parseExif(
        original,
        offset: exif[kCGImagePropertyExifOffsetTimeOriginal] as? String
      )
    }
    details.location = gps.flatMap(GeoLocation.fromGPSDictionary)
    details.tags = MediaTags(
      title: nil,
      artist: tiff[kCGImagePropertyTIFFArtist] as? String,
      album: nil,
      make: tiff[kCGImagePropertyTIFFMake] as? String,
      model: tiff[kCGImagePropertyTIFFModel] as? String,
      software: tiff[kCGImagePropertyTIFFSoftware] as? String
    )
    return details
  }
}
