import Foundation

// Host test for the parsers of untrusted EXIF text. The Android twin is `MetadataParsersTest.kt`.

func check(_ value: String, _ offset: String?, _ expected: String?, line: Int = #line) {
  let actual = MetadataDates.parseExif(value, offset: offset).map(ISO8601DateFormatter().string(from:))
  precondition(actual == expected, "line \(line): got \(actual ?? "nil"), expected \(expected ?? "nil")")
}

// The parser reads a time without an offset in the device time zone.
setenv("TZ", "UTC", 1)
NSTimeZone.resetSystemTimeZone()

check("2024:05:01 12:30:00", "+02:00", "2024-05-01T10:30:00Z")
check("2024:05:01 12:30:00", "-07:30", "2024-05-01T20:00:00Z")
check("2024:05:01 12:30:00", nil, "2024-05-01T12:30:00Z")

// A malformed offset is ignored. The large one overflows `Int` when it is multiplied.
for offset in ["bogus", "", "+", "+99:99", "+2:00", "+9223372036854775807:00", "+02:00\n"] {
  check("2024:05:01 12:30:00", offset, "2024-05-01T12:30:00Z")
}

check("1970:01:01 00:00:00", "+00:00", nil)
check("0000:00:00 00:00:00", nil, nil)
check("not a date", nil, nil)

print("MetadataDates: all checks passed")
