import CoreLocation

extension GeoLocation {
  /// A negative `verticalAccuracy` means the altitude is not valid.
  static func fromCLLocation(_ location: CLLocation) -> GeoLocation {
    GeoLocation(
      latitude: location.coordinate.latitude,
      longitude: location.coordinate.longitude,
      altitude: location.verticalAccuracy >= 0 ? location.altitude : nil
    )
  }
}
