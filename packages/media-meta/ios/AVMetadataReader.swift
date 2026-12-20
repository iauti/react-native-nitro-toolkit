import AVFoundation

/// Reads an audio/video container with AVFoundation. Loading these keys parses
/// the header (the `moov` atom for MP4/MOV) and never decodes samples.
enum AVMetadataReader {
  private static let millisPerSecond = 1000.0
  private static let degreesPerQuarterTurn = 90.0
  private static let quarterTurnsPerTurn = 4

  static func read(_ url: URL) async throws -> MediaDetails {
    let asset = AVURLAsset(url: url, options: [AVURLAssetPreferPreciseDurationAndTimingKey: false])
    let (tracks, duration, metadata, creationDate) = try await asset.load(
      .tracks, .duration, .metadata, .creationDate
    )
    guard !tracks.isEmpty else { return .unknown }

    var details = MediaDetails()
    var bitRate: Float = 0
    for track in tracks {
      let mediaType = track.mediaType
      let (dataRate, formats) = try await track.load(.estimatedDataRate, .formatDescriptions)
      bitRate += dataRate
      let codecTag = formats.first.map { CMFormatDescriptionGetMediaSubType($0).fourCCString }
      if mediaType == .video, details.video == nil {
        details.video = try await videoInfo(track, format: formats.first, codecTag: codecTag)
      } else if mediaType == .audio, details.audio == nil {
        details.audio = audioInfo(formats.first, codecTag: codecTag)
      }
    }
    details.kind = details.video != nil ? .video : (details.audio != nil ? .audio : .unknown)
    if duration.isNumeric {
      details.durationMs = duration.seconds * millisPerSecond
    }
    details.bitRate = bitRate > 0 ? Double(bitRate) : nil

    // Tags are optional extras: one that fails to load is left out instead of failing the read.
    if let date = try? await creationDate?.load(.dateValue), MetadataDates.isRealDate(date) {
      details.capturedAt = date
    }
    details.location = await string(metadata, .commonKeyLocation).flatMap(GeoLocation.fromISO6709)
    details.tags = MediaTags(
      title: await string(metadata, .commonKeyTitle),
      artist: await string(metadata, .commonKeyArtist),
      album: await string(metadata, .commonKeyAlbumName),
      make: await string(metadata, .commonKeyMake),
      model: await string(metadata, .commonKeyModel),
      software: await string(metadata, .commonKeySoftware)
    )
    return details
  }

  private static func videoInfo(
    _ track: AVAssetTrack, format: CMFormatDescription?, codecTag: String?
  ) async throws -> VideoTrackInfo {
    let (size, transform, frameRate) = try await track.load(.naturalSize, .preferredTransform, .nominalFrameRate)
    // From c and d, which a horizontal mirror does not change; same rule as the C++ reader.
    let quarterTurns = Int((atan2(-Double(transform.c), Double(transform.d)) / (.pi / 2)).rounded())
    let rotation = (quarterTurns + quarterTurnsPerTurn) % quarterTurnsPerTurn
    // `naturalSize` has the pixel aspect ratio applied; the sample description has the encoded size.
    let encoded = format.map(CMVideoFormatDescriptionGetDimensions)
    return VideoTrackInfo(
      width: encoded.map { Double($0.width) } ?? Double(size.width),
      height: encoded.map { Double($0.height) } ?? Double(size.height),
      rotationDegrees: Double(rotation) * degreesPerQuarterTurn,
      frameRate: frameRate > 0 ? Double(frameRate) : nil,
      codec: codecTag.map(VideoCodec.fromFourCC) ?? .other,
      codecTag: codecTag
    )
  }

  private static func audioInfo(_ format: CMFormatDescription?, codecTag: String?) -> AudioTrackInfo {
    let stream = format.flatMap { CMAudioFormatDescriptionGetStreamBasicDescription($0)?.pointee }
    return AudioTrackInfo(
      sampleRate: stream.map { $0.mSampleRate }.flatMap { $0 > 0 ? $0 : nil },
      channelCount: stream.map { Double($0.mChannelsPerFrame) }.flatMap { $0 > 0 ? $0 : nil },
      codec: codecTag.map(AudioCodec.fromFourCC) ?? .other,
      codecTag: codecTag
    )
  }

  private static func string(_ items: [AVMetadataItem], _ key: AVMetadataKey) async -> String? {
    guard let item = items.first(where: { $0.commonKey == key }) else { return nil }
    return try? await item.load(.stringValue)
  }
}
