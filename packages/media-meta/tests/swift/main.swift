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

// File names keep the caller's Unicode normalization: "é" stays one scalar (NFC), never "e" + U+0301.
func checkName(_ uri: String, _ expected: String?, line: Int = #line) {
  let actual = uri.mediaUriFileName
  precondition(
    actual.map { Array($0.unicodeScalars) } == expected.map { Array($0.unicodeScalars) },
    "line \(line): got \(actual ?? "nil"), expected \(expected ?? "nil")"
  )
}

let composed = "Caf\u{E9} 100% #1 \u{FC}n\u{EF}.jpg"
checkName("/var/mobile/" + composed, composed)
checkName("file:///var/mobile/Caf%C3%A9%20100%25%20%231%20%C3%BCn%C3%AF.jpg", composed)
checkName("file:///var/mobile/Cafe%CC%81.jpg", "Cafe\u{301}.jpg")
checkName("file:///var/mobile/clip.mov?x=1#t=2", "clip.mov")
checkName("file:///var/mobile/dir/", "dir")
checkName("file:///", nil)
checkName("file:///bad%ZZ.jpg", nil)

print("mediaUriFileName: all checks passed")
