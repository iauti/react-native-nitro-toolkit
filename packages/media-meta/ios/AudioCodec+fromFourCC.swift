extension AudioCodec {
  /// Core Audio format IDs and ISO BMFF sample-entry codes.
  private static let formatCodes: [String: AudioCodec] = [
    "aac ": .aac, "aach": .aac, "aacl": .aac, "aacp": .aac, "aace": .aac, "aacf": .aac, "aacg": .aac, "mp4a": .aac,
    ".mp3": .mp3,
    "opus": .opus,
    "flac": .flac,
    "alac": .alac,
    "lpcm": .pcm, "sowt": .pcm, "twos": .pcm, "in24": .pcm, "in32": .pcm, "fl32": .pcm, "fl64": .pcm,
    "ac-3": .ac3,
    "ec-3": .eac3,
    "samr": .amr, "sawb": .amr,
  ]

  static func fromFourCC(_ code: String) -> AudioCodec {
    formatCodes[code] ?? .other
  }
}
