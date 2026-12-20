import Foundation

enum MetadataDates {
  private static let exifPattern = "yyyy:MM:dd HH:mm:ss"
  /// `±HH:MM` up to 14 hours, the largest offset in use. The Android parser has the same pattern.
  private static let exifOffsetPattern = "^[+-](0[0-9]|1[0-4]):[0-5][0-9]$"
  private static let posixLocale = Locale(identifier: "en_US_POSIX")
  private static let secondsPerHour = 3600
  private static let secondsPerMinute = 60

  /// Containers without a date store 1904-01-01 or 1970-01-01; anything before this is a placeholder.
  private static let earliestRealDate = Date(timeIntervalSince1970: 365 * 24 * 3600)

  /// Parses EXIF `DateTimeOriginal` (`yyyy:MM:dd HH:mm:ss`) with its optional
  /// `OffsetTimeOriginal` (`+02:00`). Without an offset the wall-clock time is
  /// read in the device's time zone, which is what the camera most likely used.
  /// Placeholder dates become `nil`.
  static func parseExif(_ value: String, offset: String?) -> Date? {
    let formatter = DateFormatter()
    formatter.locale = posixLocale
    formatter.calendar = Calendar(identifier: .gregorian)
    formatter.timeZone = offset.flatMap(timeZone(fromOffset:)) ?? .current
    formatter.dateFormat = exifPattern
    return formatter.date(from: value.trimmingCharacters(in: .whitespaces)).flatMap { isRealDate($0) ? $0 : nil }
  }

  /// Whether a date is a real capture time rather than a placeholder.
  static func isRealDate(_ date: Date) -> Bool {
    date > earliestRealDate
  }

  private static func timeZone(fromOffset offset: String) -> TimeZone? {
    // The file is untrusted: the pattern also keeps the arithmetic below from overflowing.
    guard offset.range(of: exifOffsetPattern, options: .regularExpression) != nil,
          let hours = Int(offset.dropFirst().prefix(2)), let minutes = Int(offset.suffix(2)) else {
      return nil
    }
    let seconds = (hours * secondsPerHour + minutes * secondsPerMinute) * (offset.hasPrefix("-") ? -1 : 1)
    return TimeZone(secondsFromGMT: seconds)
  }
}
