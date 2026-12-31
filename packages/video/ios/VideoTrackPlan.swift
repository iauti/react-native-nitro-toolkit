import AVFoundation

/// The H.264 encoding of the video track: the size after `maxSize`, and the display rotation.
struct VideoTrackPlan {
  let pump: Pump
  let displayWidth: Int
  let displayHeight: Int

  static func load(_ track: AVAssetTrack, maxSize: Int?, bitRate: Int) async throws -> VideoTrackPlan {
    let (naturalSize, transform, frameRate) = try await track.load(.naturalSize, .preferredTransform, .nominalFrameRate)
    // The long side is the same before and after rotation, so the encoded size fits first.
    let encoded = FitLongSide.fit(naturalSize, maxSize: maxSize)
    let rotated = abs(transform.b) == 1 && abs(transform.c) == 1
    var compression: [String: Any] = [
      AVVideoAverageBitRateKey: bitRate,
      AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
      AVVideoMaxKeyFrameIntervalDurationKey: 2,
    ]
    if frameRate > 0 { compression[AVVideoExpectedSourceFrameRateKey] = frameRate }
    let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
      AVVideoCodecKey: AVVideoCodecType.h264,
      AVVideoWidthKey: encoded.width,
      AVVideoHeightKey: encoded.height,
      // The writer scales each frame to the encoded size; aspect fill crops at most a pixel of rounding.
      AVVideoScalingModeKey: AVVideoScalingModeResizeAspectFill,
      AVVideoCompressionPropertiesKey: compression,
    ])
    input.transform = transform
    // 4:2:0 bi-planar is the decoder's own format, so no conversion happens between reader and writer.
    let output = AVAssetReaderTrackOutput(track: track, outputSettings: [
      kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange,
    ])
    return VideoTrackPlan(
      pump: Pump(output: output, input: input),
      displayWidth: rotated ? encoded.height : encoded.width,
      displayHeight: rotated ? encoded.width : encoded.height
    )
  }
}
