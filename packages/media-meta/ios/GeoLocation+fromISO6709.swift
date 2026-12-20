import Foundation

extension GeoLocation {
  /// A signed decimal: `+37.4219`, `-122.0840`, `+010`. A `CRS…` suffix has no sign and is skipped.
  private static let iso6709Component = try! NSRegularExpression(pattern: "[+-][0-9]+(?:\\.[0-9]+)?")
  private static let maxLatitude = 90.0
  private static let maxLongitude = 180.0

  /// Parses the decimal-degrees form of ISO 6709, such as `+37.3349-122.0090+010.000/`.
  /// Other forms (degrees and minutes) give out-of-range numbers and return `nil`.
  /// The Android parser applies the same rules.
  static func fromISO6709(_ value: String) -> GeoLocation? {
    let coordinates = String(value.prefix { $0 != "/" })
    let range = NSRange(coordinates.startIndex..., in: coordinates)
    let numbers = iso6709Component.matches(in: coordinates, range: range).compactMap { match in
      Range(match.range, in: coordinates).flatMap { Double(coordinates[$0]) }
    }
    guard numbers.count >= 2, abs(numbers[0]) <= maxLatitude, abs(numbers[1]) <= maxLongitude else {
      return nil
    }
    return GeoLocation(
      latitude: numbers[0],
      longitude: numbers[1],
      altitude: numbers.count > 2 ? numbers[2] : nil
    )
  }
}
