import ImageIO

extension GeoLocation {
  private static let southRef = "S"
  private static let westRef = "W"
  /// EXIF `GPSAltitudeRef` value for "below sea level".
  private static let belowSeaLevel = 1

  /// Reads the `{GPS}` dictionary ImageIO returns for an image.
  static func fromGPSDictionary(_ gps: [CFString: Any]) -> GeoLocation? {
    guard let latitude = gps[kCGImagePropertyGPSLatitude] as? Double,
          let longitude = gps[kCGImagePropertyGPSLongitude] as? Double else {
      return nil
    }
    let south = (gps[kCGImagePropertyGPSLatitudeRef] as? String) == southRef
    let west = (gps[kCGImagePropertyGPSLongitudeRef] as? String) == westRef
    var altitude = gps[kCGImagePropertyGPSAltitude] as? Double
    if let value = altitude, (gps[kCGImagePropertyGPSAltitudeRef] as? Int) == belowSeaLevel {
      altitude = -value
    }
    return GeoLocation(
      latitude: south ? -latitude : latitude,
      longitude: west ? -longitude : longitude,
      altitude: altitude
    )
  }
}
