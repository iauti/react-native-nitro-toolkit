extension VideoCodec {
  /// ISO BMFF / QuickTime sample-entry codes. Dolby Vision `dvav`/`dva1` carry
  /// an AVC base layer, `dvh1`/`dvhe` HEVC and `dav1` AV1.
  private static let sampleEntryCodes: [String: VideoCodec] = [
    "avc1": .h264, "avc3": .h264, "dvav": .h264, "dva1": .h264,
    "hvc1": .hevc, "hev1": .hevc, "dvh1": .hevc, "dvhe": .hevc,
    "av01": .av1, "dav1": .av1,
    "vp08": .vp8,
    "vp09": .vp9,
    "apch": .prores, "apcn": .prores, "apcs": .prores, "apco": .prores,
    "ap4h": .prores, "ap4x": .prores, "aprn": .prores, "aprh": .prores,
    "mp4v": .mpeg4,
    "s263": .h263, "h263": .h263,
  ]

  static func fromFourCC(_ code: String) -> VideoCodec {
    sampleEntryCodes[code] ?? .other
  }
}
